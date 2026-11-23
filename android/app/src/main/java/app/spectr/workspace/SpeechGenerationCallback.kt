package app.spectr.workspace

import androidx.annotation.Keep
import java.util.concurrent.atomic.AtomicLong

/** JNI requires invoke([F)Ljava/lang/Integer; on the concrete class.
 * A synthetic invokedynamic lambda exposes only invoke(Object).
 * Keep this typed callback intact through Android packaging/shrinking.
 */
@Keep
class SpeechGenerationCallback(
    private val generation: AtomicLong,
    private val token: Long
) : (FloatArray) -> Int {
    override fun invoke(samples: FloatArray): Int = if (generation.get() == token) 1 else 0
}
