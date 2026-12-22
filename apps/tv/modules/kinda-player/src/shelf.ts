import { requireOptionalNativeModule } from 'expo'

/** Ekran główny Apple TV. Na innych platformach modułu nie ma. */
export const KindaShelf = requireOptionalNativeModule<{ save(shelf: string | null): void; refresh(): void }>('KindaShelf')
