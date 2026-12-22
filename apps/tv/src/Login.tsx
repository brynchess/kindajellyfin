import { ApiError, Jellyfin, type Device } from '@kinda/core'
import { useEffect, useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { edge, glass, ink, soft, text, u } from './theme'
import { Button, Rise } from './ui'

export function Login({ device, onDone }: { device: Device; onDone: (c: Jellyfin) => void }) {
  const [address, setAddress] = useState('')
  const [server, setServer] = useState<{ client: Jellyfin; name: string; quick: boolean }>()
  const [code, setCode] = useState<{ Code: string; Secret: string }>()
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const attempt = async (work: () => Promise<void>, on401: string) => {
    setBusy(true); setError('')
    try { await work() } catch (e) {
      setError(e instanceof ApiError ? (e.status === 401 ? on401 : e.message) : 'Nie ma połączenia z serwerem. Sprawdź adres i czy telewizor jest w tej samej sieci.')
    }
    setBusy(false)
  }
  const connect = () => attempt(async () => {
    const { client, info } = await Jellyfin.connect(address, device)
    const quick = await client.quickConnectEnabled().catch(() => false)
    const qc = quick ? await client.quickConnectStart().catch(() => undefined) : undefined
    setCode(qc)
    setServer({ client, name: info.ServerName, quick: !!qc })
  }, 'Serwer odrzucił połączenie.')
  const finish = (c: Jellyfin) => onDone(Jellyfin.resume({ ...c.session!, serverName: server!.name }, device))

  useEffect(() => {
    if (!server || !code) return
    let live = true
    const tick = setInterval(async () => {
      try {
        const c = await server.client.quickConnectFinish(code.Secret)
        if (c && live) { live = false; clearInterval(tick); finish(c) }
      } catch (e) {
        // 404 oznacza, że kod wygasł; bierzemy nowy bez pytania.
        if (live && e instanceof ApiError && e.status === 404) setCode(await server.client.quickConnectStart().catch(() => undefined))
      }
    }, 3000)
    return () => { live = false; clearInterval(tick) }
  }, [server, code])

  if (!server) {
    return (
      <Rise style={s.page}>
        <Text style={text.hero}>Połącz z Jellyfinem</Text>
        <TextInput style={s.input} value={address} onChangeText={setAddress} onSubmitEditing={connect} placeholder="Adres serwera, np. 192.168.0.10:8096" placeholderTextColor={soft} autoCapitalize="none" autoCorrect={false} keyboardType="url" hasTVPreferredFocus />
        {!!error && <Text style={text.body}>{error}</Text>}
        <View style={s.row}><Button title={busy ? 'Łączę…' : 'Połącz'} onPress={() => { if (address && !busy) void connect() }} /></View>
      </Rise>
    )
  }
  return (
    <Rise style={[s.page, { flexDirection: 'row', alignItems: 'center', gap: u(120) }]}>
      {server.quick && code && (
        <View style={{ flex: 1, gap: u(26) }}>
          <Text style={text.title}>Zaloguj kodem</Text>
          <Text style={s.code}>{code.Code.slice(0, 3)} {code.Code.slice(3)}</Text>
          <Text style={text.body}>Na telefonie lub komputerze otwórz Jellyfina, wejdź w swój profil, wybierz Quick Connect i wpisz ten kod.</Text>
        </View>
      )}
      <View style={{ flex: 1, gap: u(26) }}>
        <Text style={text.title}>{server.quick ? 'albo hasłem' : `Zaloguj się: ${server.name}`}</Text>
        <TextInput style={s.input} value={name} onChangeText={setName} placeholder="Nazwa użytkownika" placeholderTextColor={soft} autoCapitalize="none" autoCorrect={false} />
        <TextInput style={s.input} value={password} onChangeText={setPassword} placeholder="Hasło" placeholderTextColor={soft} secureTextEntry />
        {!!error && <Text style={text.body}>{error}</Text>}
        <View style={s.row}><Button title={busy ? 'Loguję…' : 'Zaloguj'} onPress={() => { if (!busy) void attempt(async () => finish(await server.client.login(name, password)), 'Nazwa lub hasło się nie zgadza.') }} /></View>
      </View>
    </Rise>
  )
}
const s = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', gap: u(40), padding: edge },
  row: { flexDirection: 'row' },
  input: { fontFamily: 'KindaSemi', fontSize: u(30), color: ink, backgroundColor: glass, borderRadius: u(20), paddingHorizontal: u(30), height: u(84), maxWidth: u(1000) },
  code: { fontFamily: 'KindaDisplay', fontSize: u(150), color: ink, fontVariant: ['tabular-nums'] },
})
