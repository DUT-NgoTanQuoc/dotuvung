"use client";

import { useState, useTransition } from "react";
import { Eye, History, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteAttempt, searchAttemptHistory } from "@/app/admin/actions/attempts";
import type { AttemptsPageData } from "@/lib/quiz/attempt-history";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { IconActionButton, LinkIconButton } from "@/components/icon-action-button";

export function AttemptsTable({ initialPage }: { initialPage: AttemptsPageData }) {
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [query, setQuery] = useState("");
  const [isPending, startTransition] = useTransition();
  const { attempts, page, hasMore } = currentPage;

  function loadPage(search: string, nextPage: number) {
    startTransition(async () => {
      try {
        setCurrentPage(await searchAttemptHistory(search, nextPage));
      } catch {
        toast.error("Không tải được lịch sử làm bài.");
      }
    });
  }

  function remove(attempt: AttemptsPageData["attempts"][number]) {
    if (!confirm(`Xoá lượt làm bài của "${attempt.studentName}"? Không thể hoàn tác.`)) return;
    startTransition(async () => {
      try {
        await deleteAttempt(attempt.id);
      } catch {
        toast.error("Không xoá được lượt làm bài.");
        return;
      }
      const nextPage = attempts.length === 1 && page > 1 ? page - 1 : page;
      setCurrentPage({ ...currentPage, attempts: attempts.filter(({ id }) => id !== attempt.id) });
      toast.success("Đã xoá lượt làm bài");
      try {
        setCurrentPage(await searchAttemptHistory(currentPage.query, nextPage));
      } catch {
        toast.error("Đã xoá lượt làm bài nhưng chưa tải lại được lịch sử.");
      }
    });
  }

  return (
    <div className="space-y-4" aria-busy={isPending}>
      <form className="flex flex-wrap gap-2" onSubmit={(event) => {
        event.preventDefault();
        if (!isPending) loadPage(query, 1);
      }}>
        <Input className="w-full sm:max-w-sm" aria-label="Tìm theo tên học sinh hoặc bộ từ" placeholder="Tìm theo tên học sinh hoặc bộ từ" value={query} maxLength={120} onChange={(event) => setQuery(event.target.value)} />
        <Button type="submit" disabled={isPending}>Tìm</Button>
        {currentPage.query && <Button type="button" variant="outline" disabled={isPending} onClick={() => { setQuery(""); loadPage("", 1); }}>Xoá lọc</Button>}
      </form>

      <div className="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tên</TableHead>
              <TableHead>Bộ từ</TableHead>
              <TableHead>Điểm</TableHead>
              <TableHead>Kết quả</TableHead>
              <TableHead>Thời gian làm</TableHead>
              <TableHead>Nộp lúc</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {attempts.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-zinc-400">
                  <div className="flex flex-col items-center gap-2">
                    <History className="h-8 w-8 text-zinc-300" />
                    {currentPage.query ? "Không tìm thấy kết quả phù hợp" : "Chưa có lượt làm bài nào"}
                  </div>
                </TableCell>
              </TableRow>
            )}
            {attempts.map((a, i) => (
              <TableRow
                key={a.id}
                className="animate-in fade-in slide-in-from-bottom-1 duration-300"
                style={{ animationDelay: `${Math.min(i, 10) * 25}ms`, animationFillMode: "backwards" }}
              >
                <TableCell className="font-medium">{a.studentName}</TableCell>
                <TableCell>{a.set.title}</TableCell>
                <TableCell>
                  {a.score}/{a.total}
                </TableCell>
                <TableCell>
                  <Badge
                    className={
                      a.isPass
                        ? "bg-green-600 text-white hover:bg-green-600"
                        : "bg-red-600 text-white hover:bg-red-600"
                    }
                  >
                    {a.isPass ? "PASS" : "FAIL"}
                  </Badge>
                </TableCell>
                <TableCell>{a.duration ?? "-"}s</TableCell>
                <TableCell className="text-zinc-500">
                  {a.finishedAt ? new Date(a.finishedAt).toLocaleString("vi-VN") : "-"}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <LinkIconButton
                      label="Xem chi tiết"
                      icon={<Eye className="h-4 w-4" />}
                      href={`/admin/attempts/${a.id}`}
                    />
                    <IconActionButton label="Xoá lượt làm bài" icon={<Trash2 className="h-4 w-4" />} className="text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950" disabled={isPending} onClick={() => remove(a)} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <nav aria-label="Phân trang lịch sử" className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm text-zinc-500">Trang {page} · {attempts.length} lượt</p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" disabled={isPending || page === 1} onClick={() => loadPage(currentPage.query, page - 1)}>Trang trước</Button>
          <Button type="button" variant="outline" disabled={isPending || !hasMore} onClick={() => loadPage(currentPage.query, page + 1)}>Trang sau</Button>
        </div>
      </nav>
    </div>
  );
}
