package com.stickyshoes.core

import android.content.Context
import android.os.Build
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HydrationRecord
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.Record as HealthRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.Device
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Length
import androidx.health.connect.client.units.Mass
import androidx.health.connect.client.units.Volume
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.time.Instant
import java.time.ZoneId
import kotlin.reflect.KClass

/** One entry for Health Connect, see src/health.ts. Times in seconds since 1970. */
class HealthEntry : Record {
  @Field val id: String = ""
  @Field val kind: String = ""
  @Field val from: Double = 0.0
  @Field val to: Double = 0.0
  @Field val value: Double = 0.0
  @Field val title: String = ""
  @Field val type: String = ""
  @Field val kcal: Double = 0.0
  @Field val metres: Double = 0.0
  @Field val protein: Double? = null
  @Field val fat: Double? = null
  @Field val carbs: Double? = null
  @Field val fibre: Double? = null
}

class HealthGone : Record {
  @Field val id: String = ""
  @Field val kind: String = ""
}

/** Writes into Health Connect and reads nothing from it. A newer entry with the same name takes the place of the older one. */
object Health {
  private val types: Map<String, KClass<out HealthRecord>> = mapOf(
    "steps" to StepsRecord::class, "distance" to DistanceRecord::class, "energy" to ActiveCaloriesBurnedRecord::class,
    "water" to HydrationRecord::class, "weight" to WeightRecord::class, "food" to NutritionRecord::class, "workout" to ExerciseSessionRecord::class,
  )
  val permissions: Set<String> = types.values.map { HealthPermission.getWritePermission(it) }.toSet()

  fun available(context: Context) = Build.VERSION.SDK_INT >= 28 && HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE

  /** What of it may be written */
  suspend fun allowed(context: Context): Set<String> =
    if (available(context)) HealthConnectClient.getOrCreate(context).permissionController.getGrantedPermissions().intersect(permissions) else emptySet()

  private fun sport(type: String) = when (type) {
    "outdoor_run", "indoor_run", "track_run", "trail_run" -> ExerciseSessionRecord.EXERCISE_TYPE_RUNNING
    "outdoor_walk", "indoor_walk" -> ExerciseSessionRecord.EXERCISE_TYPE_WALKING
    "outdoor_cycle" -> ExerciseSessionRecord.EXERCISE_TYPE_BIKING
    "indoor_cycle" -> ExerciseSessionRecord.EXERCISE_TYPE_BIKING_STATIONARY
    "strength" -> ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING
    "trail", "mountain_hike" -> ExerciseSessionRecord.EXERCISE_TYPE_HIKING
    "stairs" -> ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING
    "pool_swim" -> ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_POOL
    "open_swim" -> ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_OPEN_WATER
    "yoga" -> ExerciseSessionRecord.EXERCISE_TYPE_YOGA
    "pilates" -> ExerciseSessionRecord.EXERCISE_TYPE_PILATES
    "tennis" -> ExerciseSessionRecord.EXERCISE_TYPE_TENNIS
    "table_tennis" -> ExerciseSessionRecord.EXERCISE_TYPE_TABLE_TENNIS
    "badminton" -> ExerciseSessionRecord.EXERCISE_TYPE_BADMINTON
    "ice_skating" -> ExerciseSessionRecord.EXERCISE_TYPE_ICE_SKATING
    "skating", "skateboarding" -> ExerciseSessionRecord.EXERCISE_TYPE_SKATING
    else -> ExerciseSessionRecord.EXERCISE_TYPE_OTHER_WORKOUT
  }

  private fun record(entry: HealthEntry, version: Long): HealthRecord? {
    val from = Instant.ofEpochSecond(entry.from.toLong())
    // Water and food are over in a moment, but here everything needs a length
    val to = Instant.ofEpochSecond(maxOf(entry.to, entry.from + 1).toLong())
    val zone = ZoneId.systemDefault().rules
    val (start, end) = zone.getOffset(from) to zone.getOffset(to)
    val phone = Device(type = Device.TYPE_PHONE)
    val counted = Metadata.autoRecorded(clientRecordId = entry.id, clientRecordVersion = version, device = phone)
    val typed = Metadata.manualEntry(clientRecordId = entry.id, clientRecordVersion = version, device = phone)
    return when (entry.kind) {
      "steps" -> StepsRecord(from, start, to, end, count = entry.value.toLong().coerceIn(1, 1_000_000), metadata = counted)
      "distance" -> DistanceRecord(from, start, to, end, distance = Length.meters(entry.value), metadata = counted)
      "energy" -> ActiveCaloriesBurnedRecord(from, start, to, end, energy = Energy.kilocalories(entry.value), metadata = counted)
      "water" -> HydrationRecord(from, start, to, end, volume = Volume.milliliters(entry.value), metadata = typed)
      "weight" -> WeightRecord(from, start, weight = Mass.kilograms(entry.value), metadata = typed)
      "food" -> NutritionRecord(
        from, start, to, end, metadata = typed, name = entry.title, energy = Energy.kilocalories(entry.kcal), protein = entry.protein?.let(Mass::grams),
        totalFat = entry.fat?.let(Mass::grams), totalCarbohydrate = entry.carbs?.let(Mass::grams), dietaryFiber = entry.fibre?.let(Mass::grams),
      )
      "workout" -> ExerciseSessionRecord(from, start, to, end, metadata = Metadata.activelyRecorded(clientRecordId = entry.id, clientRecordVersion = version, device = phone), exerciseType = sport(entry.type), title = entry.title)
      else -> null
    }
  }

  suspend fun write(context: Context, entries: List<HealthEntry>, version: Double) {
    val may = allowed(context)
    val all = entries.filter { one -> types[one.kind]?.let { HealthPermission.getWritePermission(it) in may } == true }.mapNotNull { record(it, version.toLong()) }
    if (all.isNotEmpty()) HealthConnectClient.getOrCreate(context).insertRecords(all)
  }

  suspend fun remove(context: Context, gone: List<HealthGone>) {
    val may = allowed(context)
    for ((kind, list) in gone.groupBy { it.kind }) {
      val type = types[kind] ?: continue
      if (HealthPermission.getWritePermission(type) in may) HealthConnectClient.getOrCreate(context).deleteRecords(type, emptyList(), list.map { it.id })
    }
  }
}
