package com.stickyshoes.core

import android.Manifest
import android.annotation.SuppressLint
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import org.json.JSONArray
import java.io.File

/**
 * Measures the way of a running session, also with the screen off or another app open. Every place is written down first and only
 * then told to the app: when Android has stopped the app, or it is busy, nothing of the way is lost.
 */
class TrackService : Service(), LocationListener {
  companion object {
    private const val FILE = "track.jsonl"
    private val lock = Any()
    private fun file(context: Context) = File(context.filesDir, FILE)

    fun allowed(context: Context) = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED

    /** Only while our app is open: Android does not let a closed one begin with it */
    fun start(context: Context) {
      if (!allowed(context)) throw IllegalStateException("Sticky Shoes needs your precise location to measure the way. Turn it on in the settings of your phone.")
      val places = context.getSystemService(LocationManager::class.java)
      if (!places.isProviderEnabled(LocationManager.GPS_PROVIDER)) throw IllegalStateException("Location is switched off on this phone. Turn it on to measure the way.")
      ContextCompat.startForegroundService(context, Intent(context, TrackService::class.java))
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, TrackService::class.java))
    }

    /** What was measured since the last time, oldest first: [latitude, longitude, height or null, accuracy, seconds since 1970] */
    fun take(context: Context): List<List<Double?>> = synchronized(lock) {
      val file = file(context)
      if (!file.exists()) return emptyList()
      val lines = runCatching { file.readLines() }.getOrDefault(emptyList())
      file.delete()
      // The last line may be half written when the phone went out
      lines.mapNotNull { line -> runCatching { JSONArray(line).let { one -> (0 until 5).map { if (one.isNull(it)) null else one.getDouble(it) } } }.getOrNull() }
    }
  }

  private var awake: PowerManager.WakeLock? = null
  private var going = false

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val type = if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0
    try {
      ServiceCompat.startForeground(this, Live.ID, Live.note(this), type)
      listen()
    } catch (error: Exception) {
      stopSelf()
      return START_NOT_STICKY
    }
    return START_STICKY
  }

  // The permission was asked for in start()
  @SuppressLint("MissingPermission", "WakelockTimeout")
  private fun listen() {
    if (going) return
    getSystemService(LocationManager::class.java).requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 0f, this, Looper.getMainLooper())
    awake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "stickyshoes:session").apply { acquire() }
    going = true
  }

  override fun onLocationChanged(location: Location) {
    val line = JSONArray()
      .put(location.latitude)
      .put(location.longitude)
      .put(if (location.hasAltitude()) location.altitude else null as Any?)
      .put(if (location.hasAccuracy()) location.accuracy.toDouble() else -1.0)
      .put(location.time / 1000.0)
    synchronized(lock) { runCatching { file(this).appendText("$line\n") } }
    StickyCoreModule.tell("fixes")
  }

  // Older Androids stop the app when these are missing
  override fun onProviderEnabled(provider: String) {}
  override fun onProviderDisabled(provider: String) {}
  @Deprecated("Deprecated in Java")
  override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}

  override fun onDestroy() {
    runCatching { getSystemService(LocationManager::class.java).removeUpdates(this) }
    awake?.takeIf { it.isHeld }?.release()
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    super.onDestroy()
  }
}
