package com.stickyshoes.core

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.Uri

/** The sound of the opening, played like the sounds of Android itself and not like music: nothing when the phone is silent, and whatever else plays goes on */
object Sounds {
  private var player: MediaPlayer? = null

  /** `address`: the name of a resource in the finished app, a real address while it is being developed */
  @Synchronized
  fun load(context: Context, address: String) {
    stop()
    if (context.getSystemService(AudioManager::class.java).ringerMode != AudioManager.RINGER_MODE_NORMAL) return
    val from = if (address.contains("://")) {
      Uri.parse(address)
    } else {
      val id = context.resources.getIdentifier(address, "raw", context.packageName)
      if (id == 0) return
      Uri.parse("android.resource://${context.packageName}/$id")
    }
    val next = MediaPlayer()
    try {
      next.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
      next.setDataSource(context, from)
      next.prepare()
      player = next
    } catch (error: Exception) {
      next.release()
    }
  }

  @Synchronized
  fun play() {
    runCatching { player?.start() }
  }

  @Synchronized
  fun stop() {
    player?.release()
    player = null
  }
}
