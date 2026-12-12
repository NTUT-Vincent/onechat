"use client";

import {
  CopilotKitProvider,
  CopilotChat,
} from "@copilotkit/react-core/v2";

export default function Home() {
  return (
    <CopilotKitProvider runtimeUrl="/api/copilotkit">
      <main className="app">
        <header>OneChat</header>

        <section className="chat">
          <CopilotChat />
        </section>
      </main>
    </CopilotKitProvider>
  );
}
