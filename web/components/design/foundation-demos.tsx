"use client";

import { Bell, BookOpen, Search } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CodeInput } from "@/components/ui/code-input";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { Money } from "@/components/format/money";
import { JalaliDate } from "@/components/format/jalali-date";

export function FoundationDemos() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>دکمه و دیالوگ</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>باز کردن دیالوگ</Button>
            </DialogTrigger>
            <DialogContent
              title="تأیید عملیات"
              description="این یک دیالوگ نمونه است؛ متن اثر عملیات باید همین‌جا نوشته شود."
            >
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setOpen(false)}>
                  انصراف
                </Button>
                <Button variant="danger" onClick={() => setOpen(false)}>
                  تأیید
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          <Button
            variant="secondary"
            onClick={() =>
              toast({
                title: "ذخیره شد",
                description: "تغییرات با موفقیت ثبت شد.",
                tone: "success",
              })
            }
          >
            نمایش توست
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>کد ۶ رقمی</CardTitle>
        </CardHeader>
        <CardContent>
          <CodeInput
            id="demo-code"
            label="کد تحویل"
            hint="برای آزمایش، هر ۶ رقم را وارد کنید."
            value={code}
            onChange={setCode}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>تب‌ها</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="incoming">
            <TabsList>
              <TabsTrigger value="incoming">دریافتی</TabsTrigger>
              <TabsTrigger value="outgoing">ارسالی</TabsTrigger>
            </TabsList>
            <TabsContent value="incoming">
              <p className="type-body-sm text-ink-muted">
                محتوای تب دریافتی.
              </p>
            </TabsContent>
            <TabsContent value="outgoing">
              <p className="type-body-sm text-ink-muted">
                محتوای تب ارسالی.
              </p>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>قالب‌بندی</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Input label="نام نمایشی" placeholder="مثلاً سارا" />
          <Input
            label="شمارهٔ همراه"
            dir="ltr"
            inputMode="numeric"
            placeholder="09xxxxxxxxx"
            className="text-start"
            error="شمارهٔ واردشده معتبر نیست."
          />
          <p className="type-body-sm text-ink-muted">
            مبلغ مشارکت: <Money irr={200_000} /> — مهلت:{" "}
            <JalaliDate value="2026-12-07T12:00:00Z" style="weekday" />
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function StaticShowcase() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="flex flex-col gap-3">
        <p className="type-label text-ink">نشان‌ها</p>
        <div className="flex flex-wrap gap-2">
          <Badge>خنثی</Badge>
          <Badge tone="primary">در امانت</Badge>
          <Badge tone="accent">جدید</Badge>
          <Badge tone="success">تکمیل‌شده</Badge>
          <Badge tone="warning">در انتظار پرداخت</Badge>
          <Badge tone="danger">تأخیر</Badge>
          <Badge tone="info">اطلاع</Badge>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <p className="type-label text-ink">آواتار</p>
        <div className="flex items-center gap-3">
          <Avatar name="سارا محمدی" />
          <Avatar name="رضا کریمی" size="lg" />
          <Avatar name="نیکا" size="sm" />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <Alert tone="info" title="کد به طرف مقابل پیامک شده است.">
          کد ۶ رقمی را از او بگیرید و اینجا وارد کنید.
        </Alert>
        <Alert tone="danger" title="پرداخت ناموفق بود.">
          تا پایان مهلت می‌توانید دوباره تلاش کنید.
        </Alert>
      </div>

      <EmptyState
        icon={BookOpen}
        title="هنوز کتابی ثبت نکرده‌اید"
        hint="با ثبت اولین کتاب، آن را در معرض امانت قرار دهید."
        action={<Button size="sm">ثبت کتاب</Button>}
      />

      <EmptyState icon={Search} title="کتابی با این مشخصات پیدا نشد" />
      <EmptyState icon={Bell} title="اعلانی ندارید" />
    </div>
  );
}
