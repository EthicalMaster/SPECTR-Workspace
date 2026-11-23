package app.spectr.workspace

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import com.k2fsa.sherpa.onnx.*
import java.io.File
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicLong

/** One inference worker. No network or remote files; only bundled, verified assets. */
class OfflineVoice(private val context: Context) {
    private val worker = Executors.newSingleThreadExecutor()
    private val generation = AtomicLong()
    private var engine: OfflineTts? = null
    @Volatile private var closed = false
    private val audioLock = Any()
    private var track: AudioTrack? = null
    private val cache = LinkedHashMap<String, GeneratedAudio>(16, .75f, true)
    private var cacheBytes = 0

    fun stop() {
        generation.incrementAndGet()
        synchronized(audioLock) { try { track?.pause(); track?.flush() } catch (_: Exception) {} }
    }
    private fun copyAssets(path: String, target: File) {
        val names = context.assets.list(path) ?: emptyArray()
        if (names.isNotEmpty()) {
            target.mkdirs()
            for (name in names) copyAssets("$path/$name", File(target, name))
        } else context.assets.open(path).use { input -> target.outputStream().use { input.copyTo(it) } }
    }
    private fun load(): OfflineTts {
        engine?.let { return it }
        val root = File(context.filesDir, "kokoro-v1_0")
        val marker = File(root, ".complete")
        if (!marker.exists()) {
            root.deleteRecursively(); root.mkdirs()
            copyAssets("kokoro", root)
            marker.writeText("60703707bc05ccd48d60e1eb723f38b07d6e474795a0b6a588d7220400e0f7a4")
        }
        val config = OfflineTtsConfig(model = OfflineTtsModelConfig(
            kokoro = OfflineTtsKokoroModelConfig(model = "$root/model.onnx", voices = "$root/voices.bin",
                tokens = "$root/tokens.txt", dataDir = "$root/espeak-ng-data",
                lexicon = "$root/lexicon-us-en.txt", lang = "en"), numThreads = 2, debug = false))
        return OfflineTts(config = config).also { engine = it }
    }
    fun speak(text: String, voice: String, event: (String) -> Unit) {
        if (closed) return
        stop()
        val token = generation.get()
        worker.execute {
            fun current() = !closed && token == generation.get()
            if (!current()) return@execute
            try {
                event("starting")
                val tts = load()
                if (!current()) return@execute
                val key = "$voice|$text"
                val audio = cache[key] ?: tts.generateWithCallback(text, if (voice == "am_onyx") 17 else 2, 1f, SpeechGenerationCallback(generation, token))
                if (!current()) return@execute
                if (audio.samples.isEmpty()) throw IllegalStateException("Empty audio")
                if (!cache.containsKey(key) && audio.samples.size * 4 <= 12 * 1024 * 1024) {
                    while (cacheBytes + audio.samples.size * 4 > 12 * 1024 * 1024 && cache.isNotEmpty()) {
                        val first = cache.entries.iterator(); val entry = first.next(); cacheBytes -= entry.value.samples.size * 4; first.remove()
                    }
                    cache[key] = audio; cacheBytes += audio.samples.size * 4
                }
                val min = AudioTrack.getMinBufferSize(audio.sampleRate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_FLOAT)
                if (min <= 0) throw IllegalStateException("Unsupported audio output")
                val output = AudioTrack.Builder().setAudioAttributes(AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                    .setAudioFormat(AudioFormat.Builder().setSampleRate(audio.sampleRate)
                        .setEncoding(AudioFormat.ENCODING_PCM_FLOAT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                    .setBufferSizeInBytes(maxOf(min, 8192)).setTransferMode(AudioTrack.MODE_STREAM).build()
                try {
                    synchronized(audioLock) { if (current()) { track = output; output.play() } }
                    if (!current()) return@execute
                    event("speaking")
                    var offset = 0
                    while (offset < audio.samples.size && current()) {
                        val count = output.write(audio.samples, offset, minOf(2048, audio.samples.size - offset), AudioTrack.WRITE_NON_BLOCKING)
                        if (count < 0) throw IllegalStateException("Audio output failed")
                        if (count == 0) Thread.sleep(10) else offset += count
                    }
                    while (current() && output.playbackHeadPosition.toLong() < audio.samples.size) Thread.sleep(20)
                    if (current()) event("done")
                } finally {
                    synchronized(audioLock) { if (track === output) track = null; output.release() }
                }
            } catch (_: Exception) { if (current()) event("error") }
              catch (_: LinkageError) { if (current()) event("error") }
        }
    }
    fun close() {
        closed = true; stop()
        worker.execute { engine?.release(); engine = null; cache.clear(); cacheBytes = 0 }
        worker.shutdown()
    }
}
