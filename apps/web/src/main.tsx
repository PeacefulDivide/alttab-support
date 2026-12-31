import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes } from "react-router";
import { ContactForm } from "./ContactForm";
import { TicketPage } from "./TicketPage";
import "./style.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <header>
        <a href="https://alttabtech.com" className="brand">AltTab<span>.</span></a>
        <Link to="/">New ticket</Link>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<ContactForm />} />
          <Route path="/t/:token" element={<TicketPage />} />
          <Route path="*" element={<h1>Page not found</h1>} />
        </Routes>
      </main>
      <footer>
            Prefer email? <a href="mailto:support@alttabtech.com">support@alttabtech.com</a>
        </footer>
    </BrowserRouter>
  </StrictMode>
);