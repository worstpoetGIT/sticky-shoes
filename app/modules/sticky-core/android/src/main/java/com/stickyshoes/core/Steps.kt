package com.stickyshoes.core

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.fitness.FitnessLocal
import com.google.android.gms.fitness.LocalRecordingClient
import com.google.android.gms.fitness.data.LocalBucket
import com.google.android.gms.fitness.data.LocalDataType
import com.google.android.gms.fitness.data.LocalField
import com.google.android.gms.fitness.request.LocalDataReadRequest
import com.google.android.gms.tasks.Tasks
import java.util.concurrent.TimeUnit

/**
 * What the phone counted, minute by minute. Google Play services count by themselves, also while the app is closed and after a
 * restart, and keep ten days. They begin when someone allows it: what was before, nobody knows.
 */
object Steps {
  private const val WAIT = 20L
  private const val STARTED = "steps.started"

  private fun allowed(context: Context) = Build.VERSION.SDK_INT < 29 ||
    ContextCompat.checkSelfPermission(context, Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED

  /** Only once: a new start may forget what was counted before. Without the permission Google stops, so it has to start again after it. */
  private fun start(context: Context, client: LocalRecordingClient) {
    val kept = Store.notes(context)
    if (kept.getBoolean(STARTED, false)) return
    Tasks.await(client.subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA), WAIT, TimeUnit.SECONDS)
    Tasks.await(client.subscribe(LocalDataType.TYPE_DISTANCE_DELTA), WAIT, TimeUnit.SECONDS)
    kept.edit().putBoolean(STARTED, true).apply()
  }

  private fun read(client: LocalRecordingClient, from: Long, to: Long, long: Int, unit: TimeUnit): List<Triple<Long, Int, Double>> {
    if (to <= from) return emptyList()
    val request = LocalDataReadRequest.Builder()
      .aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA)
      .aggregate(LocalDataType.TYPE_DISTANCE_DELTA)
      .bucketByTime(long, unit)
      .setTimeRange(from, to, TimeUnit.SECONDS)
      .build()
    return Tasks.await(client.readData(request), WAIT, TimeUnit.SECONDS).buckets.map(::counted).filter { it.second > 0 }
  }

  private fun counted(bucket: LocalBucket): Triple<Long, Int, Double> {
    val points = bucket.dataSets.flatMap { it.dataPoints }
    val steps = points.filter { LocalField.FIELD_STEPS in it.dataType.fields }.sumOf { it.getValue(LocalField.FIELD_STEPS).asInt() }
    val metres = points.filter { LocalField.FIELD_DISTANCE in it.dataType.fields }.sumOf { it.getValue(LocalField.FIELD_DISTANCE).asFloat().toDouble() }
    return Triple(bucket.getStartTime(TimeUnit.SECONDS), steps, metres)
  }

  /** `steps` and `metres` of all of it, and [second, steps, metres] of every minute that has any. The same as Steps.swift. */
  fun counted(context: Context, from: Double, to: Double): Map<String, Any> {
    if (!allowed(context)) {
      Store.notes(context).edit().putBoolean(STARTED, false).apply()
      throw IllegalStateException("This phone may not count steps for our app yet.")
    }
    val able = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(context, LocalRecordingClient.LOCAL_RECORDING_CLIENT_MIN_VERSION_CODE)
    if (able != ConnectionResult.SUCCESS) throw IllegalStateException("Counting steps needs a newer version of Google Play services.")
    val client = FitnessLocal.getLocalRecordingClient(context)
    start(context, client)
    val hours = read(client, from.toLong(), to.toLong(), 1, TimeUnit.HOURS)
    val minutes = hours.flatMap { (at) -> read(client, at, minOf(at + 3600, to.toLong()), 1, TimeUnit.MINUTES) }
    return mapOf(
      "steps" to hours.sumOf { it.second },
      "metres" to hours.sumOf { it.third },
      "minutes" to minutes.map { (at, steps, metres) -> listOf(at.toDouble(), steps.toDouble(), metres) },
    )
  }
}
