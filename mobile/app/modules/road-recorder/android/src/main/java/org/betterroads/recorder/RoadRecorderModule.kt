package org.betterroads.recorder

import android.content.Context
import android.content.Intent
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.functions.Queues
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.File
import java.io.FileInputStream
import java.util.UUID

/** All journal operations and callbacks share this monitor. No bridge event buffering. */
internal object Journal {
  val lock = Any()
  fun directory(context: Context) = File(context.noBackupFilesDir, "road-recording").apply { mkdirs() }
  fun metadata(context: Context) = File(directory(context), "session.json")
  fun samples(context: Context) = File(directory(context), "samples.jsonl")
  fun read(context: Context): JSONObject? = metadata(context).takeIf { it.exists() }?.let { JSONObject(it.readText(Charsets.UTF_8)) }
  fun save(context: Context, value: JSONObject) {
    val file = android.util.AtomicFile(metadata(context))
    val stream = file.startWrite()
    try { stream.write(value.toString().toByteArray()); file.finishWrite(stream) }
    catch (e: Exception) { file.failWrite(stream); throw e }
  }
  fun status(context: Context): String? = synchronized(lock) {
    val value = read(context) ?: return@synchronized null
    value.put("running", RecordingService.active != null)
    value.put("lastSampleAt", RecordingService.lastSampleAt)
    value.put("lastLocationAt", RecordingService.lastLocationAt)
    value.toString()
  }
}

class RoadRecorderModule : Module() {
  private val context: Context get() = requireNotNull(appContext.reactContext)
  override fun definition() = ModuleDefinition {
    Name("RoadRecorder")
    AsyncFunction("status") { Journal.status(context) }
    AsyncFunction("start") { config: String ->
      val activity = appContext.currentActivity
      check(activity != null && !activity.isFinishing && !activity.isDestroyed) { "Open the app before starting a journey." }
      synchronized(Journal.lock) {
        check(Journal.read(context) == null) { "Finish the saved journey before starting another." }
        val value = JSONObject().put("id", UUID.randomUUID().toString())
          .put("config", JSONObject(config)).put("startedAt", System.currentTimeMillis())
        Journal.samples(context).writeText("")
        Journal.save(context, value)
        try {
          val intent = Intent(context, RecordingService::class.java)
          if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent) else context.startService(intent)
        } catch (e: Exception) {
          Journal.metadata(context).delete(); Journal.samples(context).delete()
          throw IllegalStateException(
            "Could not start background recording. Keep BetterRoads open, grant location permission, then try again. (${e.message})",
            e,
          )
        }
        value.toString()
      }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("stop") {
      synchronized(Journal.lock) { RecordingService.active?.finish(null) }
      Journal.status(context)
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("read") { offset: Double ->
      synchronized(Journal.lock) {
        try {
          val file = Journal.samples(context)
          val start = offset.toLong()
          if (!file.exists()) {
            return@synchronized JSONObject().put("rows", JSONArray()).put("offset", 0).toString()
          }
          if (start < 0 || start > file.length()) {
            throw IllegalArgumentException("Invalid journal offset: $offset (file size: ${file.length()})")
          }
          val rows = JSONArray()
          var consumed = 0L
          FileInputStream(file).use { raw ->
            raw.channel.position(start)
            BufferedInputStream(raw, 64 * 1024).use { input ->
              val line = StringBuilder()
              var lineStart = 0L
              var count = 0
              while (count < 1000) {
                val code = input.read()
                if (code < 0) {
                  // Incomplete final record at EOF — leave offset at the start of that line.
                  consumed = lineStart
                  break
                }
                consumed += 1
                if (code == '\n'.code) {
                  val text = line.toString()
                  line.setLength(0)
                  if (text.isEmpty()) {
                    lineStart = consumed
                    continue
                  }
                  try {
                    rows.put(JSONArray(text))
                    count++
                    lineStart = consumed
                  } catch (e: Exception) {
                    android.util.Log.w("RoadRecorderModule", "Stopping at corrupt journal line: ${e.message}")
                    // Do not invent a sample; next read resumes at this line start.
                    consumed = lineStart
                    break
                  }
                } else {
                  line.append(code.toChar())
                }
              }
            }
          }
          JSONObject().put("rows", rows).put("offset", start + consumed).toString()
        } catch (e: Exception) {
          android.util.Log.e("RoadRecorderModule", "Failed to read journal", e)
          throw IllegalStateException("Failed to read journal at offset $offset: ${e.message}", e)
        }
      }
    }
    AsyncFunction("clear") { id: String ->
      synchronized(Journal.lock) {
        check(RecordingService.active == null) { "Recording is still active." }
        check(Journal.read(context)?.getString("id") == id) { "Session changed." }
        check(Journal.samples(context).delete() || !Journal.samples(context).exists())
        check(Journal.metadata(context).delete())
        (context.getSystemService(Context.NOTIFICATION_SERVICE) as android.app.NotificationManager)
          .cancel(RecordingService.ERROR_NOTIFICATION_ID)
      }
    }
    AsyncFunction("mark") { markerType: String ->
      synchronized(Journal.lock) {
        val service = RecordingService.active ?: throw IllegalStateException("Recording is not active.")
        service.appendMarker(markerType)
      }
    }.runOnQueue(Queues.MAIN)
  }
}
