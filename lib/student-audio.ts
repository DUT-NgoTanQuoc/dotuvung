const AUDIO_KEY = "dotuvung-student-audio";
const AUDIO_CHANGE_EVENT = "dotuvung:audio-change";

let storageOverride: boolean | undefined;
let audio: { context: AudioContext; output: GainNode } | undefined;

export function isStudentAudioEnabled() {
  if (storageOverride !== undefined) return storageOverride;

  try {
    return window.localStorage.getItem(AUDIO_KEY) !== "off";
  } catch {
    return true;
  }
}

export function subscribeToStudentAudio(onChange: () => void) {
  function handleStorage(event: StorageEvent) {
    if (event.key !== AUDIO_KEY && event.key !== null) return;
    applyAudioSetting(isStudentAudioEnabled());
    onChange();
  }

  window.addEventListener(AUDIO_CHANGE_EVENT, onChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(AUDIO_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", handleStorage);
  };
}

function applyAudioSetting(enabled: boolean) {
  if (audio) audio.output.gain.value = enabled ? 1 : 0;
  if (!enabled) window.speechSynthesis?.cancel();
}

export function setStudentAudioEnabled(enabled: boolean) {
  try {
    window.localStorage.setItem(AUDIO_KEY, enabled ? "on" : "off");
    storageOverride = undefined;
  } catch {
    // Keep the setting for this session when browser storage is unavailable.
    storageOverride = enabled;
  }

  applyAudioSetting(enabled);
  if (enabled) prepareAnswerAudio();
  window.dispatchEvent(new Event(AUDIO_CHANGE_EVENT));
}

export function prepareAnswerAudio() {
  if (!isStudentAudioEnabled() || typeof window.AudioContext !== "function") return;

  try {
    if (!audio || audio.context.state === "closed") {
      const context = new AudioContext();
      const output = context.createGain();
      output.connect(context.destination);
      audio = { context, output };
    }
    if (audio.context.state !== "running") void audio.context.resume().catch(() => {});
    return audio;
  } catch {
    // A blocked audio device must never prevent an answer from being handled.
  }
}

export function speakEnglish(text: string) {
  if (!isStudentAudioEnabled() || !window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.85;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

export function playAnswerSound(correct: boolean) {
  const graph = prepareAnswerAudio();
  if (!graph) return;
  const { context, output } = graph;

  const notes = correct ? [660, 880] : [330, 247];
  const startsAt = context.currentTime;
  for (const [index, frequency] of notes.entries()) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const start = startsAt + index * 0.075;
    oscillator.frequency.value = frequency;
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(0.08, start + 0.014);
    envelope.gain.linearRampToValueAtTime(0, start + 0.09);
    oscillator.connect(envelope);
    envelope.connect(output);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(start + 0.09);
  }
}
