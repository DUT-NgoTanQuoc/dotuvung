"use client";

import { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isStudentAudioEnabled, setStudentAudioEnabled, subscribeToStudentAudio } from "@/lib/student-audio";

export function StudentAudioToggle() {
  const enabled = useSyncExternalStore(subscribeToStudentAudio, isStudentAudioEnabled, () => true);
  const Icon = enabled ? Volume2 : VolumeX;

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Âm thanh"
      aria-pressed={enabled}
      title={enabled ? "Tắt âm thanh" : "Bật âm thanh"}
      className="size-11 rounded-xl"
      onClick={() => setStudentAudioEnabled(!enabled)}
    >
      <Icon aria-hidden />
    </Button>
  );
}
