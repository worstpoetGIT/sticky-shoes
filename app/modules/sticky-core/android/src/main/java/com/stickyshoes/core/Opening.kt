package com.stickyshoes.core

import android.app.Activity
import android.graphics.Color
import android.graphics.SurfaceTexture
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.Surface
import android.view.TextureView
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import expo.modules.splashscreen.SplashScreenManager
import kotlin.math.roundToInt

/**
 * The two people of the icon walk while the app starts: a finished film over everything, played by Android itself from before our code is
 * read, so that nothing the app does can hold it up. The same as Opening.swift. Everything here happens on the main thread.
 */
object Opening {
  /** How large the film is, in dp. It stands in the middle and is never scaled. */
  private const val WIDE = 480
  private const val HIGH = 1066
  /** The picture of the start of Android, in dp */
  private const val STILL = 288
  private val PAPER = Color.rgb(240, 240, 236)
  /** In milliseconds: the shoe sticks, and comes free */
  private val BEATS = longArrayOf(1000, 2917)
  /** Half as loud as it was recorded */
  private const val VOLUME = 0.5f
  /** Whatever goes wrong: the app opens */
  private const val LONGEST = 12_000L

  private val handler = Handler(Looper.getMainLooper())
  private var page: FrameLayout? = null
  private var player: MediaPlayer? = null
  private var ended = false
  private var ready = false
  private var leaving = false
  var isOver = false
    private set
  val isOn get() = page != null

  /** The whole app without the clock and the battery of the phone, and as many pictures a second as its screen can show */
  private fun dress(activity: Activity) {
    WindowCompat.getInsetsController(activity.window, activity.window.decorView).apply {
      systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      hide(WindowInsetsCompat.Type.statusBars())
      // White buttons on a dark bar: on a phone that is set to light it was a white one under our black pages
      isAppearanceLightNavigationBars = false
    }
    @Suppress("DEPRECATION")
    val screen = activity.windowManager.defaultDisplay
    val now = screen.mode
    val best = screen.supportedModes.filter { it.physicalWidth == now.physicalWidth && it.physicalHeight == now.physicalHeight }.maxByOrNull { it.refreshRate }
    if (best != null && best.refreshRate > now.refreshRate + 1) activity.window.attributes = activity.window.attributes.apply { preferredDisplayModeId = best.modeId }
  }

  fun begin(activity: Activity) {
    dress(activity)
    if (page != null || isOver) return
    val moves = Settings.Global.getFloat(activity.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) > 0f
    val film = activity.resources.getIdentifier("opening", "raw", activity.packageName)
    if (!moves || film == 0) return finish()
    val dp = activity.resources.displayMetrics.density
    val middle = { wide: Int, high: Int -> FrameLayout.LayoutParams((wide * dp).roundToInt(), (high * dp).roundToInt(), Gravity.CENTER) }

    val page = FrameLayout(activity).apply {
      setBackgroundColor(PAPER)
      isClickable = true
      contentDescription = "Sticky Shoes"
      setOnClickListener { skip() }
    }
    val still = ImageView(activity)
    activity.resources.getIdentifier("splashscreen_logo", "drawable", activity.packageName).takeIf { it != 0 }?.let(still::setImageResource)
    page.addView(still, middle(STILL, STILL))
    val screen = TextureView(activity).apply { isOpaque = false }
    screen.surfaceTextureListener = object : TextureView.SurfaceTextureListener {
      override fun onSurfaceTextureAvailable(texture: SurfaceTexture, width: Int, height: Int) = play(activity, film, Surface(texture), still)
      override fun onSurfaceTextureSizeChanged(texture: SurfaceTexture, width: Int, height: Int) = Unit
      override fun onSurfaceTextureDestroyed(texture: SurfaceTexture) = true
      override fun onSurfaceTextureUpdated(texture: SurfaceTexture) = Unit
    }
    page.addView(screen, middle(WIDE, HIGH))
    // Not into the content of the page, which React Native replaces
    (activity.window.decorView as ViewGroup).addView(page, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
    this.page = page
    handler.postDelayed({ finish() }, LONGEST)

    // Android's own picture of the start goes at once, without fading: the same one lies below it
    if (Build.VERSION.SDK_INT >= 31) activity.splashScreen.setOnExitAnimationListener { it.remove() }
    SplashScreenManager.hide()
  }

  private fun play(activity: Activity, film: Int, surface: Surface, still: View) {
    if (page == null || player != null) return
    val next = MediaPlayer()
    player = next
    runCatching {
      activity.resources.openRawResourceFd(film).use { next.setDataSource(it.fileDescriptor, it.startOffset, it.length) }
      // As loud as music, so that a silent phone plays it too. Without asking for the sound of the phone, so that other music goes on.
      next.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
      next.setSurface(surface)
      next.setVolume(VOLUME, VOLUME)
      next.setOnInfoListener { _, what, _ ->
        if (what == MediaPlayer.MEDIA_INFO_VIDEO_RENDERING_START) {
          still.visibility = View.INVISIBLE
          for (beat in BEATS) handler.postDelayed({ if (!ended) page?.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS) }, beat)
        }
        false
      }
      next.setOnCompletionListener { end() }
      next.setOnErrorListener { _, _, _ -> end(); true }
      next.setOnPreparedListener { it.start() }
      next.prepareAsync()
    }.onFailure { end() }
  }

  private fun end() {
    ended = true
    leave()
  }

  /** The pages behind it stand */
  fun appReady() = handler.post {
    ready = true
    leave()
  }

  fun skip() {
    handler.post {
      runCatching { player?.setVolume(0f, 0f) }
      end()
    }
  }

  private fun leave() {
    val page = page ?: return
    if (!ended || !ready || leaving) return
    leaving = true
    page.animate().alpha(0f).setDuration(260).withEndAction { finish() }.start()
  }

  /** Also when the page goes away in the middle of it */
  fun finish() {
    if (isOver) return
    isOver = true
    runCatching { player?.release() }
    player = null
    page?.let { (it.parent as? ViewGroup)?.removeView(it) }
    page = null
    StickyCoreModule.tell("opening")
  }
}
