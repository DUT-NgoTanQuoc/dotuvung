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
      aria-label="Âm thanh"
      aria-pressed={enabled}
      className="min-h-10 rounded-xl px-3"
      onClick={() => setStudentAudioEnabled(!enabled)}
    >
      <Icon aria-hidden />
      Âm thanh {enabled ? "bật" : "tắt"}
    </Button>
  );
}
