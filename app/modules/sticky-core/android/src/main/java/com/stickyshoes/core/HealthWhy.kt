package com.stickyshoes.core

import android.app.Activity
import android.app.AlertDialog
import android.os.Bundle

/** What our app does with Health Connect, in plain words */
class HealthWhy : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    AlertDialog.Builder(this)
      .setTitle("Sticky Shoes and Health Connect")
      .setMessage("Sticky Shoes writes your steps, distance, calories, workouts, water, food and weight into Health Connect, so that your other apps have them too. It reads nothing from it. You can turn it off in Sticky Shoes under Settings, or here at any time.")
      .setPositiveButton("OK") { _, _ -> finish() }
      .setOnCancelListener { finish() }
      .show()
  }
}
