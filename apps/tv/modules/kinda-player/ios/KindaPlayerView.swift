import AetherEngine
import Combine
import ExpoModulesCore
import UIKit

/// Silnik ma żyć tyle co aplikacja: ponowne tworzenie zrywa sesję audio i tryb obrazu telewizora.
@MainActor
private enum Shared {
  static let engine: AetherEngine? = {
    let engine = try? AetherEngine()
    engine?.nativeAudioSessionActivationEnabled = true
    return engine
  }()
}

@MainActor
final class KindaPlayerView: ExpoView {
  let onStatus = EventDispatcher()
  let onTracks = EventDispatcher()
  let onTime = EventDispatcher()

  private let surface = AetherPlayerView()
  private let subtitles = SubtitleOverlay()
  private var bag = Set<AnyCancellable>()
  private var loadedURL: String?
  private var loading: Task<Void, Never>?
  private var paused = false
  private var ready = false
  private var audioPosition: Int?
  private var subtitlePosition: Int?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .black
    addSubview(surface)
    addSubview(subtitles)
    guard let engine = Shared.engine else { return }
    engine.bind(view: surface)
    observe(engine)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    surface.frame = bounds
    subtitles.frame = bounds
  }

  override func willMove(toWindow newWindow: UIWindow?) {
    super.willMove(toWindow: newWindow)
    if newWindow == nil {
      loading?.cancel()
      loadedURL = nil
      ready = false
      Shared.engine?.stop()
    }
  }

  func setSource(_ source: PlayerSource?) {
    guard let engine = Shared.engine else { return onStatus(["state": "error", "message": "Nie udało się uruchomić odtwarzacza"]) }
    guard let source, source.url != loadedURL, let url = URL(string: source.url) else { return }
    loadedURL = source.url
    ready = false
    loading?.cancel()
    loading = Task { [weak self] in
      do {
        try await engine.load(url: url, startPosition: source.startSeconds > 0 ? source.startSeconds : nil,
                              options: LoadOptions(httpHeaders: source.headers))
        guard let self, !Task.isCancelled else { return }
        self.ready = true
        self.applyTracks()
        if self.paused { engine.pause() }
      } catch is CancellationError {
        // Nowszy film zastąpił ten; to nie jest błąd.
      } catch {
        self?.onStatus(["state": "error", "message": error.localizedDescription])
      }
    }
  }

  func setPaused(_ value: Bool) {
    paused = value
    guard ready else { return }
    value ? Shared.engine?.pause() : Shared.engine?.play()
  }
  func setAudio(_ position: Int?) {
    guard position != audioPosition else { return }
    audioPosition = position
    if ready { applyAudio() }
  }
  func setSubtitle(_ position: Int?) {
    guard position != subtitlePosition else { return }
    subtitlePosition = position
    if ready { applySubtitle() }
  }
  nonisolated func seek(_ seconds: Double) {
    Task { @MainActor in await Shared.engine?.seek(to: seconds) }
  }

  private func applyTracks() { applyAudio(); applySubtitle() }
  private func applyAudio() {
    guard let engine = Shared.engine, let p = audioPosition else { return }
    let tracks = engine.audioTracks
    // Zmiana dźwięku przeładowuje sesję, więc nie prosimy o ścieżkę, która już gra.
    if tracks.indices.contains(p), engine.activeAudioTrackIndex != tracks[p].id { engine.selectAudioTrack(index: tracks[p].id) }
  }
  private func applySubtitle() {
    guard let engine = Shared.engine else { return }
    let tracks = engine.subtitleTracks.filter { !$0.isExternal }
    if let p = subtitlePosition, tracks.indices.contains(p) { engine.selectSubtitleTrack(index: tracks[p].id) } else { engine.clearSubtitle() }
  }

  private func observe(_ engine: AetherEngine) {
    engine.$playbackPhase.receive(on: RunLoop.main).sink { [weak self] phase in
      let state: String
      switch phase {
      case .idle: state = "idle"
      case .loading: state = "loading"
      case .playing: state = "playing"
      case .paused: state = "paused"
      case .seeking, .rebuffering, .stalled: state = "buffering"
      case .ended: state = "ended"
      case .error(let message):
        self?.onStatus(["state": "error", "message": message])
        return
      }
      self?.onStatus(["state": state])
    }.store(in: &bag)

    engine.$videoFormat.combineLatest(engine.$duration).receive(on: RunLoop.main).sink { [weak self] format, duration in
      self?.onTracks(["videoFormat": String(describing: format), "duration": duration])
    }.store(in: &bag)

    engine.clock.$currentTime.throttle(for: .milliseconds(250), scheduler: RunLoop.main, latest: true).sink { [weak self] time in
      self?.onTime(["time": time])
    }.store(in: &bag)

    engine.$subtitleCues.combineLatest(engine.clock.$sourceTime).receive(on: RunLoop.main).sink { [weak self] cues, time in
      self?.subtitles.show(cues.filter { $0.startTime <= time && time < $0.endTime })
    }.store(in: &bag)
  }
}
