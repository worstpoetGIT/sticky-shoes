package com.stickyshoes.core

import android.Manifest
import android.content.Context
import android.content.Intent
import android.location.Geocoder
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.core.app.NotificationManagerCompat
import androidx.health.connect.client.PermissionController
import expo.modules.interfaces.permissions.PermissionsStatus
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.lang.ref.WeakReference

/** The same as StickyCoreModule.swift, without what only a watch needs: see src/native.android.ts */
class StickyCoreModule : Module() {
  companion object {
    private var running = WeakReference<StickyCoreModule>(null)

    /** Something was tapped outside the app. When it is not running it looks for itself once it is. */
    fun tell(event: String): Boolean = runCatching {
      val module = running.get() ?: return false
      module.sendEvent(event)
      true
    }.getOrDefault(false)
  }

  private val context: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private var opened: String? = null

  private fun page(intent: Intent?): String? = intent?.getStringExtra(Notices.PAGE)?.also { intent.removeExtra(Notices.PAGE) }

  override fun definition() = ModuleDefinition {
    Name("StickyCore")
    Events("live", "drink", "notice", "fixes", "wake", "music", "opening")

    OnCreate { running = WeakReference(this@StickyCoreModule) }
    OnDestroy { if (running.get() === this@StickyCoreModule) running.clear() }
    OnNewIntent { intent ->
      page(intent)?.let {
        opened = it
        tell("notice")
      }
    }

    Function("call") { request: String -> Core.call(request) }
    AsyncFunction("keepScreenOn") { on: Boolean ->
      appContext.currentActivity?.let { activity ->
        activity.runOnUiThread {
          if (on) activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
      }
      Unit
    }
    AsyncFunction("stepsCounted") Coroutine { from: Double, to: Double ->
      withContext(Dispatchers.IO) { Steps.counted(context, from, to) }
    }

    Function("healthAvailable") { Health.available(context) }
    AsyncFunction("healthAllow") { promise: Promise ->
      val activity = appContext.currentActivity as? ComponentActivity
      if (activity == null) {
        promise.resolve(false)
      } else {
        activity.runOnUiThread {
          var asking: ActivityResultLauncher<Set<String>>? = null
          asking = activity.activityResultRegistry.register("sticky.health", PermissionController.createRequestPermissionResultContract()) { granted ->
            asking?.unregister()
            promise.resolve(granted.any { it in Health.permissions })
          }
          asking.launch(Health.permissions)
        }
      }
    }
    AsyncFunction("healthWrite") Coroutine { entries: List<HealthEntry>, version: Double -> withContext(Dispatchers.IO) { Health.write(context, entries, version) } }
    AsyncFunction("healthRemove") Coroutine { gone: List<HealthGone> -> withContext(Dispatchers.IO) { Health.remove(context, gone) } }

    AsyncFunction("liveStart") { name: String, _: String, card: LiveCard -> Live.start(context, name, card) }
    AsyncFunction("liveUpdate") { card: LiveCard -> Live.show(context, card) }
    AsyncFunction("liveEnd") { Live.end(context) }
    Function("liveAllowed") { NotificationManagerCompat.from(context).areNotificationsEnabled() }
    Function("liveCommands") { Live.take(context) }

    AsyncFunction("trackStart") { TrackService.start(context) }
    AsyncFunction("trackStop") { TrackService.stop(context) }
    Function("trackTake") { TrackService.take(context) }
    // Android may stop an app that "saves battery" in the middle of a hike
    Function("batteryAllow") {
      @Suppress("BatteryLife")
      appContext.currentActivity?.startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:${context.packageName}")))
      Unit
    }
    Function("batteryFree") { context.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(context.packageName) }

    Function("widgetShow") { text: String?, took: List<String>, kinds: List<String> ->
      Store.save(context, text, took)
      for (kind in kinds) Widgets.draw(context, kind)
      true
    }
    Function("widgetDrawn") { Store.drawn }
    Function("widgetTaps") {
      Store.taps(context).map { tap ->
        val drink = tap.getJSONObject("drink")
        mapOf("key" to tap.getString("key"), "id" to drink.getString("id"), "ml" to drink.getInt("ml"), "time" to drink.getDouble("time"), "gone" to tap.getBoolean("gone"))
      }
    }

    AsyncFunction("noticesAllowed") { promise: Promise ->
      val permissions = appContext.permissions
      if (NotificationManagerCompat.from(context).areNotificationsEnabled()) {
        promise.resolve("yes")
      } else if (Build.VERSION.SDK_INT < 33 || permissions == null) {
        promise.resolve("no")
      } else {
        permissions.getPermissions({ answer -> promise.resolve(if (answer.values.all { it.canAskAgain && it.status != PermissionsStatus.GRANTED }) "ask" else "no") }, Manifest.permission.POST_NOTIFICATIONS)
      }
    }
    AsyncFunction("noticesAllow") { promise: Promise ->
      val permissions = appContext.permissions
      if (Build.VERSION.SDK_INT < 33 || permissions == null) {
        promise.resolve(NotificationManagerCompat.from(context).areNotificationsEnabled())
      } else {
        permissions.askForPermissions({ answer -> promise.resolve(answer.values.all { it.status == PermissionsStatus.GRANTED }) }, Manifest.permission.POST_NOTIFICATIONS)
      }
    }
    AsyncFunction("smaller") Coroutine { address: String, longest: Double -> withContext(Dispatchers.IO) { Smaller.jpeg(context, address, longest) } }
    AsyncFunction("openingOn") { Opening.isOn }
    AsyncFunction("openingReady") { Opening.appReady(); Unit }
    AsyncFunction("openingSkip") { Opening.skip() }
    AsyncFunction("keepFile") Coroutine { address: String -> withContext(Dispatchers.IO) { Photos.keep(context, address) } }
    Function("touch") { name: String -> Touch.play(context, name) }
    View(GlassView::class) { Name("Glass") }
    View(FilmView::class) {
      Name("Film")
      AsyncFunction("record") { view: FilmView, seconds: Double, name: String, promise: Promise -> view.record(seconds, name, promise) }
    }
    AsyncFunction("noticesWaiting") { Notices.waiting(context) }
    AsyncFunction("noticeTest") { title: String, body: String, seconds: Double -> Notices.test(context, title, body, seconds) }
    AsyncFunction("noticesPlan") { list: List<PlannedNotice> -> Notices.plan(context, list) }
    Function("noticeTapped") { (opened ?: page(appContext.currentActivity?.intent)).also { opened = null } }
    Function("noticesSkipped") { Notices.skipped(context) }
    Function("noticesSaved") { days: List<String> -> Notices.saved(context, days) }

    AsyncFunction("findPlaces") Coroutine { typed: String, near: List<Double>? ->
      withContext(Dispatchers.IO) { places(typed, near) }
    }
  }

  /** Around where someone is first, and when there is nothing, anywhere */
  @Suppress("DEPRECATION")
  private fun places(typed: String, near: List<Double>?): List<Map<String, Any>> {
    if (!Geocoder.isPresent()) throw IllegalStateException("This phone cannot search for addresses.")
    val finder = Geocoder(context)
    val around = if (near?.size == 2) finder.getFromLocationName(typed, 6, near[0] - 0.4, near[1] - 0.7, near[0] + 0.4, near[1] + 0.7) else null
    return (around?.takeIf { it.isNotEmpty() } ?: finder.getFromLocationName(typed, 6)).orEmpty().map { found ->
      val street = listOfNotNull(found.subThoroughfare, found.thoroughfare).joinToString(" ")
      val name = found.featureName?.takeIf { it.any(Char::isLetter) } ?: street.ifEmpty { typed }
      mapOf("name" to name, "area" to listOfNotNull(found.locality ?: found.subAdminArea, found.postalCode).joinToString(", "), "lat" to found.latitude, "lon" to found.longitude)
    }
  }
}
