package com.stickyshoes.core

import android.app.Activity
import android.content.Context
import android.os.Bundle
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

/** Tells the opening that somebody opened the app. Expo finds it by its name. */
class OpeningPackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context?): List<ReactActivityLifecycleListener> = listOf(object : ReactActivityLifecycleListener {
    override fun onCreate(activity: Activity, savedInstanceState: Bundle?) = Opening.begin(activity)
    override fun onDestroy(activity: Activity) = Opening.finish()
  })
}
