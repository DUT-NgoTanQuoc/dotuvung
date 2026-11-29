"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { AlertCircle, BookOpen, Loader2 } from "lucide-react";
import { startAttempt, type StartAttemptState } from "@/app/actions/quiz";
import { Button } from "@/components/ui/button";
import { StudentAudioToggle } from "@/components/StudentAudioToggle";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

type SetOption = { slug: string; title: string; totalQuestions: number; allowStudy: boolean };

const initialState: StartAttemptState = {};
const subscribeToStudyDraft = () => () => {};
const studyDraftKey = (slug: string) => `dotuvung-study-draft:${slug}`;

export function StartCard({
  sets,
  defaultSlug,
  defaultName,
  restoreStudyDraft,
}: {
  sets: SetOption[];
  defaultSlug?: string;
  defaultName?: string;
  restoreStudyDraft: boolean;
}) {
  const [state, formAction, pending] = useActionState(startAttempt, initialState);
  const validDefaultSlug = defaultSlug && sets.some((s) => s.slug === defaultSlug) ? defaultSlug : undefined;
  const [selectedSlug, setSelectedSlug] = useState(validDefaultSlug ?? sets[0]?.slug ?? "");
  const [editedName, setEditedName] = useState<string | null>(null);
  const draftName = useSyncExternalStore(subscribeToStudyDraft, () => {
    if (!restoreStudyDraft || !validDefaultSlug) return "";
    try {
      return window.sessionStorage.getItem(studyDraftKey(validDefaultSlug)) ?? "";
    } catch {
      return "";
    }
  }, () => "");
  const studentName = editedName ?? defaultName ?? draftName;
  const canStudy = sets.some((set) => set.slug === selectedSlug && set.allowStudy);

  function saveStudyDraft() {
    try {
      const key = studyDraftKey(selectedSlug);
      const name = studentName.trim().slice(0, 60);
      if (name) window.sessionStorage.setItem(key, name);
      else window.sessionStorage.removeItem(key);
    } catch {
      // Học bài vẫn mở được khi trình duyệt chặn lưu trữ.
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.15, ease: "easeInOut" }}
      className="w-full max-w-[500px]"
    >
      <Card className="rounded-[24px] border border-white/70 bg-white/80 p-5 shadow-[0_20px_50px_-15px_rgba(176,197,246,0.5)] backdrop-blur-xl sm:p-10">
        <CardContent className="p-0">
          <div className="mb-3 flex justify-end">
            <StudentAudioToggle />
          </div>
          <form action={formAction} className="space-y-4">
            <input type="hidden" name="setSlug" value={selectedSlug} />
            <div className="space-y-2">
              <Label htmlFor="start-set" className="text-[#334155]">Bộ từ vựng</Label>
              <Select value={selectedSlug} onValueChange={setSelectedSlug}>
                <SelectTrigger id="start-set" className="h-14 w-full min-w-0 rounded-2xl border-transparent bg-white/80 px-4 text-base text-[#334155] transition-all duration-200 ease-in-out data-[placeholder]:text-[#94A3B8]">
                  <SelectValue placeholder="Chọn bộ từ vựng" />
                </SelectTrigger>
                <SelectContent position="popper" align="start" className="max-w-(--radix-select-content-available-width)">
                  {sets.map((s) => (
                    <SelectItem key={s.slug} value={s.slug} className="min-h-11 whitespace-normal">
                      {s.title} ({s.totalQuestions} từ)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="start-student-name" className="text-[#334155]">Tên để dò bài</Label>
              <Input
                id="start-student-name"
                name="studentName"
                required
                minLength={2}
                maxLength={60}
                autoComplete="name"
                value={studentName}
                onChange={(event) => setEditedName(event.target.value)}
                className="h-14 rounded-2xl border-transparent bg-white/80 px-4 text-base text-[#334155] transition-all duration-200 ease-in-out focus-visible:border-[#B0C5F6] focus-visible:shadow-[0_0_20px_rgba(176,197,246,0.4)] focus-visible:ring-0"
              />
            </div>

            {state?.error && (
              <Alert variant="destructive" className="animate-in fade-in slide-in-from-top-1">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            )}

            <div className="flex gap-3">
              {canStudy && !pending && (
                <Button asChild variant="outline" className="h-14 flex-1 rounded-2xl text-base font-semibold">
                  <Link
                    href={`/study/${encodeURIComponent(selectedSlug)}`}
                    onClick={saveStudyDraft}
                    prefetch={false}
                  >
                    <BookOpen aria-hidden />
                    Học bài
                  </Link>
                </Button>
              )}
              <Button
                type="submit"
                className="h-14 flex-1 rounded-2xl text-base font-semibold shadow-md"
                disabled={pending || !selectedSlug}
              >
                {pending ? <Loader2 aria-label="Đang bắt đầu" className="animate-spin" /> : "Dò bài"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </motion.div>
  );
}
