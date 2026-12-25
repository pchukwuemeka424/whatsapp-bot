"use client";

import { MessagesTable } from "@/components/devices/messages-table";
import { WarningsTable } from "@/components/devices/warnings-panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function AdminLogsTabs() {
  return (
    <Tabs defaultValue="messages">
      <TabsList>
        <TabsTrigger value="messages">Message log</TabsTrigger>
        <TabsTrigger value="warnings">Filter events</TabsTrigger>
      </TabsList>
      <TabsContent value="messages" className="pt-2">
        <MessagesTable url="/api/admin/logs?type=messages" showDevice />
      </TabsContent>
      <TabsContent value="warnings" className="pt-2">
        <WarningsTable url="/api/admin/logs?type=warnings" showDevice />
      </TabsContent>
    </Tabs>
  );
}
