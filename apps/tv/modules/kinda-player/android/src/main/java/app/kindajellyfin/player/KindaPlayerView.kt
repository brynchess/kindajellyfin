package app.kindajellyfin.player

import android.content.Context
import android.graphics.Color
import android.net.Uri
import androidx.media3.common.*
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.CaptionStyleCompat
import androidx.media3.ui.PlayerView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

@UnstableApi
class KindaPlayerView(context: Context, appContext: AppContext) :
  ExpoView(context, appContext), Player.Listener {
  override val shouldUseAndroidLayout = true
  private val onTime by EventDispatcher()
  private val onStatus by EventDispatcher()
  private val onTracks by EventDispatcher()
  val player = ExoPlayer.Builder(context).build()
  private val screen = PlayerView(context)
  var source: Source? = null
  var audio: Int? = null
  var subtitle: Int? = null
  var external: Int? = null
  private var loaded: String? = null
  private val tick = object : Runnable {
    override fun run() {
      if (player.isPlaying) reportTime()
      postDelayed(this, 500)
    }
  }

  init {
    screen.useController = false
    screen.isFocusable = false
    screen.descendantFocusability = FOCUS_BLOCK_DESCENDANTS
    screen.player = player
    addView(screen, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    player.setAudioAttributes(AudioAttributes.DEFAULT, true)
    player.addListener(this)
    post(tick)
  }

  fun update() {
    val input = source ?: return
    if (loaded == input.url) {
      select(player.currentTracks)
      return
    }
    loaded = input.url
    val subtitles = input.externalSubtitles.map {
      MediaItem.SubtitleConfiguration.Builder(Uri.parse(it.url))
        .setId("external-${it.index}")
        .setMimeType(if (it.format == "ass") MimeTypes.TEXT_SSA else MimeTypes.APPLICATION_SUBRIP)
        .build()
    }
    val item = MediaItem.Builder().setUri(input.url).setSubtitleConfigurations(subtitles)
    if (Uri.parse(input.url).path?.endsWith(".m3u8") == true) item.setMimeType(MimeTypes.APPLICATION_M3U8)
    val http = DefaultHttpDataSource.Factory().setDefaultRequestProperties(input.headers)
    val media = DefaultMediaSourceFactory(http).createMediaSource(item.build())
    player.setMediaSource(media, (input.startSeconds * 1000).toLong())
    player.prepare()
  }

  private fun select(tracks: Tracks) {
    if (tracks.groups.isEmpty()) return
    // Media3 może pominąć nieobsługiwany obraz lub dźwięk bez zgłoszenia błędu.
    fun missingDecoder(type: Int) = tracks.containsType(type) && !tracks.isTypeSupported(type, true)
    if (missingDecoder(C.TRACK_TYPE_VIDEO) || missingDecoder(C.TRACK_TYPE_AUDIO)) {
      unsupported()
      return
    }
    val params = player.trackSelectionParameters.buildUpon()
    for (type in listOf(C.TRACK_TYPE_AUDIO, C.TRACK_TYPE_TEXT)) {
      val groups = tracks.groups.filter { it.type == type }
      val group = when {
        type == C.TRACK_TYPE_AUDIO -> audio?.let { groups.getOrNull(it) }
        external != null -> groups.find { it.getTrackFormat(0).id == "external-$external" }
        else -> subtitle?.let { index ->
          groups.filterNot { it.getTrackFormat(0).id?.startsWith("external-") == true }.getOrNull(index)
        }
      }
      if (group != null && !group.isTrackSupported(0, true)) {
        unsupported()
        return
      }
      params.clearOverridesOfType(type)
      params.setTrackTypeDisabled(type, type == C.TRACK_TYPE_TEXT && group == null)
      if (group != null) params.setOverrideForType(TrackSelectionOverride(group.mediaTrackGroup, 0))
    }
    val next = params.build()
    if (next != player.trackSelectionParameters) player.trackSelectionParameters = next
  }

  fun style(style: SubtitleStyle) {
    screen.subtitleView?.apply {
      setFractionalTextSize(0.053f * style.scale.toFloat())
      setBottomPaddingFraction(style.bottom.toFloat())
      setStyle(CaptionStyleCompat(Color.parseColor(style.color),
        if (style.box) 0x99000000.toInt() else Color.TRANSPARENT,
        Color.TRANSPARENT, CaptionStyleCompat.EDGE_TYPE_OUTLINE, Color.BLACK, null))
    }
  }

  override fun onTracksChanged(tracks: Tracks) {
    select(tracks)
    reportTracks()
  }

  private fun reportTracks() {
    val video = player.videoFormat
    val format = when {
      video?.sampleMimeType == MimeTypes.VIDEO_DOLBY_VISION -> "dolbyVision"
      video?.colorInfo?.colorTransfer == C.COLOR_TRANSFER_ST2084 -> "hdr10"
      video?.colorInfo?.colorTransfer == C.COLOR_TRANSFER_HLG -> "hlg"
      else -> "sdr"
    }
    onTracks(mapOf("videoFormat" to format, "duration" to player.duration.coerceAtLeast(0) / 1000.0))
  }

  private fun reportTime() = onTime(mapOf("time" to player.currentPosition / 1000.0))

  override fun onEvents(player: Player, events: Player.Events) {
    if (!events.containsAny(Player.EVENT_PLAYBACK_STATE_CHANGED, Player.EVENT_IS_PLAYING_CHANGED,
        Player.EVENT_PLAY_WHEN_READY_CHANGED, Player.EVENT_RENDERED_FIRST_FRAME)) return
    val state = when (player.playbackState) {
      Player.STATE_BUFFERING -> if (this.player.videoFormat == null) "loading" else "buffering"
      Player.STATE_READY -> {
        reportTracks()
        reportTime()
        if (player.isPlaying) "playing" else "paused"
      }
      Player.STATE_ENDED -> "ended"
      else -> return
    }
    onStatus(mapOf("state" to state))
  }

  private fun unsupported() {
    onStatus(mapOf("state" to "error", "message" to "Media3 · UNSUPPORTED_TRACK"))
  }

  override fun onPlayerError(error: PlaybackException) {
    onStatus(mapOf("state" to "error", "message" to "Media3 · ${error.errorCodeName}"))
  }

  fun release() {
    removeCallbacks(tick)
    player.removeListener(this)
    screen.player = null
    player.release()
  }
}
