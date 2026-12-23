package app.kindajellyfin.player

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class Subtitle : Record {
  @Field var index = -1
  @Field var url = ""
  @Field var format = "srt"
}

class Source : Record {
  @Field var url = ""
  @Field var headers: Map<String, String> = emptyMap()
  @Field var startSeconds = 0.0
  @Field var externalSubtitles: List<Subtitle> = emptyList()
}

class SubtitleStyle : Record {
  @Field var scale = 1.0
  @Field var color = "#ffffff"
  @Field var box = false
  @Field var bottom = 0.08
}

class KindaPlayerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("KindaPlayer")
    View(KindaPlayerView::class) {
      Events("onStatus", "onTracks", "onTime")
      Prop("source") { view: KindaPlayerView, source: Source -> view.source = source }
      Prop("paused") { view: KindaPlayerView, paused: Boolean -> view.player.playWhenReady = !paused }
      Prop("rate") { view: KindaPlayerView, rate: Float -> view.player.setPlaybackSpeed(rate) }
      Prop("audioPosition") { view: KindaPlayerView, index: Int? -> view.audio = index }
      Prop("subtitlePosition") { view: KindaPlayerView, index: Int? -> view.subtitle = index }
      Prop("externalSubtitle") { view: KindaPlayerView, index: Int? -> view.external = index }
      Prop("subtitleStyle") { view: KindaPlayerView, style: SubtitleStyle -> view.style(style) }
      AsyncFunction("seek") { view: KindaPlayerView, seconds: Double ->
        view.player.seekTo((seconds * 1000).toLong())
      }
      OnViewDidUpdateProps { view -> view.update() }
      OnViewDestroys { view -> view.release() }
    }
  }
}
