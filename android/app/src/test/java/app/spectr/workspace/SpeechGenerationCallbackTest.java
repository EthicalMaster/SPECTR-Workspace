package app.spectr.workspace;
import org.junit.Test;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.concurrent.atomic.AtomicLong;
import static org.junit.Assert.*;
public class SpeechGenerationCallbackTest {
 @Test public void nativeLookupFindsTypedBoxedCallbackAndCancellationWorks() throws Exception {
  AtomicLong generation = new AtomicLong(4);
  SpeechGenerationCallback callback = new SpeechGenerationCallback(generation,4);
  Method method = callback.getClass().getDeclaredMethod("invoke",float[].class);
  assertEquals(Integer.class,method.getReturnType());
  assertTrue(Modifier.isPublic(method.getModifiers()));
  assertFalse(Modifier.isStatic(method.getModifiers()));
  assertEquals(Integer.valueOf(1),method.invoke(callback,new float[]{0.1f}));
  generation.incrementAndGet();
  assertEquals(Integer.valueOf(0),method.invoke(callback,new float[]{0.1f}));
 }
}
