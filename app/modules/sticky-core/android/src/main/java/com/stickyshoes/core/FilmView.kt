package com.stickyshoes.core

import android.content.Context
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.net.Uri
import android.view.Choreographer
import android.view.Surface
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.Promise
import expo.modules.kotlin.views.ExpoView
import java.io.File
import kotlin.concurrent.thread

/** Films what is inside of it, as it moves on the screen, into a video of 9:16 without sound. The same as FilmView.swift. */
class FilmView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private companion object {
    const val WIDE = 1080
    const val HIGH = 1920
    const val PER_SECOND = 30
    const val STOPPED = "The video was stopped. Keep the app open until it is ready."
  }

  /** `cancelled`: nobody wants it any more */
  private class Film(val codec: MediaCodec, val surface: Surface, val file: File, val promise: Promise, @Volatile var cancelled: Boolean = false)

  private var film: Film? = null

  /** React Native puts everything in its place */
  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) = Unit

  fun record(seconds: Double, name: String, promise: Promise) {
    if (film != null || width == 0 || height == 0) return promise.reject("ERR_FILM", "There is nothing to film yet.", null)
    val film = try {
      val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, WIDE, HIGH).apply {
        setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
        setInteger(MediaFormat.KEY_BIT_RATE, 4_000_000)
        setInteger(MediaFormat.KEY_FRAME_RATE, PER_SECOND)
        setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
      }
      val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
      codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
      val surface = codec.createInputSurface()
      codec.start()
      Film(codec, surface, File(context.cacheDir, "$name.mp4").apply { delete() }, promise)
    } catch (error: Exception) {
      return promise.reject("ERR_FILM", error.message ?: "The video could not be made.", error)
    }
    this.film = film
    thread(name = "film") { write(film) }

    val apart = 1_000_000_000L / PER_SECOND
    var began = 0L
    var last = 0L
    Choreographer.getInstance().postFrameCallback(object : Choreographer.FrameCallback {
      override fun doFrame(now: Long) {
        if (began == 0L) began = now
        if (film.cancelled || now - began >= seconds * 1_000_000_000L) {
          this@FilmView.film = null
          runCatching { film.codec.signalEndOfInputStream() }
          return
        }
        // Screens draw 60 or 120 times a second
        if (last == 0L || now - last >= apart * 9 / 10) {
          last = now
          runCatching { frame(film.surface) }.onFailure { film.cancelled = true }
        }
        Choreographer.getInstance().postFrameCallback(this)
      }
    })
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    film?.cancelled = true
  }

  override fun onWindowVisibilityChanged(visibility: Int) {
    super.onWindowVisibilityChanged(visibility)
    if (visibility != VISIBLE) film?.cancelled = true
  }

  private fun frame(surface: Surface) {
    val canvas = surface.lockHardwareCanvas()
    try {
      canvas.drawColor(android.graphics.Color.BLACK)
      canvas.scale(WIDE.toFloat() / width, HIGH.toFloat() / height)
      draw(canvas)
    } finally {
      surface.unlockCanvasAndPost(canvas)
    }
  }

  /** On a thread of its own: takes what the encoder has ready until there is no more */
  private fun write(film: Film) {
    var muxer: MediaMuxer? = null
    var written = 0
    val result = runCatching {
      val into = MediaMuxer(film.file.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4).also { muxer = it }
      val about = MediaCodec.BufferInfo()
      var track = -1
      var first = -1L
      while (true) {
        val index = film.codec.dequeueOutputBuffer(about, 100_000)
        if (index == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
          track = into.addTrack(film.codec.outputFormat)
          into.start()
        } else if (index >= 0) {
          val part = film.codec.getOutputBuffer(index)
          val isPicture = about.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0
          if (part != null && about.size > 0 && isPicture && track >= 0) {
            if (first < 0) first = about.presentationTimeUs
            about.presentationTimeUs -= first
            into.writeSampleData(track, part, about)
            written++
          }
          film.codec.releaseOutputBuffer(index, false)
          if (about.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
        }
      }
      check(written > 0) { "The video could not be made." }
      into.stop()
    }
    runCatching { muxer?.release() }
    runCatching { film.codec.stop() }
    film.codec.release()
    film.surface.release()
    val error = result.exceptionOrNull()
    when {
      film.cancelled -> film.promise.reject("ERR_FILM", STOPPED, null)
      error != null -> film.promise.reject("ERR_FILM", error.message ?: "The video could not be made.", error)
      else -> film.promise.resolve(Uri.fromFile(film.file).toString())
    }
  }
}
