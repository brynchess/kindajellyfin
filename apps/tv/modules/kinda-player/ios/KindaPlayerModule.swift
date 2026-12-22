import ExpoModulesCore

public final class KindaPlayerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("KindaPlayer")

    View(KindaPlayerView.self) {
      Events("onStatus", "onTracks", "onTime")

      Prop("source") { (view: KindaPlayerView, source: PlayerSource?) in view.setSource(source) }
      Prop("paused") { (view: KindaPlayerView, paused: Bool) in view.setPaused(paused) }
      Prop("audioPosition") { (view: KindaPlayerView, position: Int?) in view.setAudio(position) }
      Prop("subtitlePosition") { (view: KindaPlayerView, position: Int?) in view.setSubtitle(position) }

      AsyncFunction("seek") { (view: KindaPlayerView, seconds: Double) in
        Task { @MainActor in view.seek(seconds) }
      }
    }
  }
}

struct PlayerSource: Record {
  @Field var url: String = ""
  @Field var headers: [String: String] = [:]
  @Field var startSeconds: Double = 0
}
