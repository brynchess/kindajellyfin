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

      Prop("externalSubtitle") { (view: KindaPlayerView, index: Int?) in view.setExternalSubtitle(index) }
      Prop("rate") { (view: KindaPlayerView, rate: Double?) in view.setRate(rate ?? 1) }
      Prop("subtitleDelay") { (view: KindaPlayerView, seconds: Double?) in view.setSubtitleDelay(seconds ?? 0) }
      Prop("audioDelay") { (view: KindaPlayerView, seconds: Double?) in view.setAudioDelay(seconds ?? 0) }
      Prop("subtitleStyle") { (view: KindaPlayerView, style: PlayerSubtitleStyle?) in view.setSubtitleStyle(style ?? PlayerSubtitleStyle()) }

      AsyncFunction("seek") { (view: KindaPlayerView, seconds: Double) in
        view.seek(seconds)
      }
    }
  }
}

struct PlayerSource: Record {
  @Field var url: String = ""
  @Field var headers: [String: String] = [:]
  @Field var startSeconds: Double = 0
  @Field var externalSubtitles: [PlayerSubtitleFile] = []
  @Field var lossless: Bool = false
}

/// Osobny plik napisów; `index` to numer ścieżki z Jellyfina.
struct PlayerSubtitleFile: Record {
  @Field var index: Int = 0
  @Field var url: String = ""
  @Field var format: String = "srt"
}

struct PlayerSubtitleStyle: Record {
  @Field var scale: Double = 1
  @Field var color: String = "#ffffff"
  @Field var box: Bool = false
  /// Dolny margines jako część wysokości ekranu.
  @Field var bottom: Double = 0.08
}
