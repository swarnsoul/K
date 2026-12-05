"use client";

import React, { useState, useRef } from "react";

export function DesktopContactFooter() {
  const formRef = useRef<HTMLFormElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSend = async () => {
    const form = formRef.current;
    if (!form) return;

    if (form.reportValidity && !form.reportValidity()) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const formData = new FormData(form);

    try {
      const response = await fetch("https://formspree.io/f/mzerwzko", {
        method: "POST",
        body: formData,
        headers: {
          Accept: "application/json",
        },
      });

      if (response.ok) {
        setIsSubmitted(true);
        form.reset();
      } else {
        const data = await response.json().catch(() => ({}));
        if (data && data.errors && data.errors.length > 0) {
          setErrorMessage(data.errors.map((err: any) => err.message).join(", "));
        } else {
          setErrorMessage("Oops! There was an issue submitting your message. Please try again.");
        }
      }
    } catch {
      setErrorMessage("Network error. Please try again or email prajapatikanak315@gmail.com directly.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <footer
      id="contact"
      className="relative w-[1440px] h-[709px] border-b border-black border-solid overflow-hidden bg-transparent select-none"
      data-node-id="649:1250"
    >
      {/* ─── 1. PURPLE FOOTER CONTAINER (Matches Figma Frame 199, node 705:1093) ─── */}
      <div
        className="absolute bg-[#8364fc] h-[424px] left-0 rounded-tl-[40px] rounded-tr-[40px] top-[293px] w-[1440px] overflow-hidden"
        data-node-id="705:1093"
      >
        {/* Left Column: Logo & Tagline & Resume Button (Frame 77, node 649:1270) */}
        <div
          className="absolute flex flex-col gap-[30px] h-[290px] items-center left-[140px] top-[30px] w-[365px]"
          data-node-id="649:1270"
        >
          {/* Logo & Statement Group (Frame 200, node 705:1094) */}
          <div
            className="flex flex-col gap-[10px] items-center shrink-0 w-full"
            data-node-id="705:1094"
          >
            {/* Devanagari Signature Logo in Pure White (node 649:1271) */}
            <div className="h-[139px] relative shrink-0 w-[275px]" data-node-id="649:1271">
              <img
                src="/assets/logo-vectorized-white.svg"
                alt="Kanak artistic signature logo"
                className="w-full h-full object-contain block pointer-events-none select-none"
                draggable={false}
              />
            </div>

            {/* Bio Statement in Pure White (node 649:1310) */}
            <p
              className="font-['Almarena_Neue'] font-normal text-[20px] leading-[30px] text-center text-white w-full select-none"
              data-node-id="649:1310"
            >
              Blending strategy, creativity, and user empathy into every experience I design.
            </p>
          </div>

          {/* Download Resume Button (Component 31, node 708:1010 / 708:1012) */}
          <div className="w-[365px] h-[48px] shrink-0" data-node-id="708:1012">
            <a
              id="resume"
              href="/Kanak-Resume.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="w-[365px] h-[48px] bg-white hover:bg-black border-[0.365px] border-black hover:border-white rounded-[21.923px] shadow-[0px_2.923px_7.308px_0px_rgba(0,0,0,0.3)] flex items-center justify-center font-['Almarena_Neue'] font-semibold text-[18.269px] leading-[32.885px] text-black hover:text-white transition-all duration-200 cursor-pointer no-squiggle select-none"
              data-node-id="708_1009"
              data-cursor-key="contact-resume-btn"
            >
              Download resume
            </a>
          </div>
        </div>
      </div>

      {/* ─── 2. RIGHT COLUMN: Contact Form Scalloped Card & Pen Tool (Frame 66, node 649:1251) ─── */}
      <div
        className="absolute left-[681px] top-0 w-[705.57px] h-[662px] pointer-events-auto"
        data-node-id="649:1251"
      >
        <div className="relative w-full h-full">
          {/* Scalloped Form Container (Frame 32, node 649:1253) */}
          <div
            className="absolute left-0 top-[80.99px] w-[607.42px] h-[581.01px]"
            data-node-id="649:1253"
            data-cursor-key="contact-card"
          >
            {/* Green scalloped SVG card background (node 649:1254) */}
            <img
              src="/assets/union-2.svg"
              alt="Contact card background"
              className="absolute inset-0 w-full h-full block pointer-events-none select-none"
              data-node-id="649:1254"
              draggable={false}
            />

            {isSubmitted ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-10 z-10">
                {/* Green checkmark circle */}
                <div className="w-[60px] h-[60px] rounded-full bg-[#1fad4e]/15 border border-[#1fad4e]/30 flex items-center justify-center mb-4">
                  <svg
                    width="30"
                    height="30"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#1fad4e"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>

                <h3 className="font-['Architects_Daughter'] text-[38px] leading-[48px] text-black mb-2">
                  Thanks!
                </h3>

                <p className="font-['Almarena_Neue'] text-[18px] leading-[28px] text-black/75 max-w-[360px] mb-6">
                  The form was submitted successfully.
                </p>

                <button
                  type="button"
                  onClick={() => setIsSubmitted(false)}
                  className="px-6 h-[44px] bg-[#c2f2d2] hover:bg-[#1fad4e] border-[0.365px] border-[#1fad4e] hover:border-[#c2f2d2] rounded-[21.923px] shadow-[0px_2.923px_7.308px_0px_rgba(0,0,0,0.3)] flex items-center justify-center font-['Almarena_Neue'] font-semibold text-[16px] text-[#1fad4e] hover:text-[#c2f2d2] transition-all duration-200 cursor-pointer select-none"
                  data-cursor-key="contact-send-btn"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <>
                {/* Card Headline (node 649:1268) */}
                <div
                  className="absolute left-[62.7px] top-[83.46px] w-[482.09px] text-center pointer-events-none select-none"
                  data-node-id="649:1268"
                >
                  <h3 className="font-['Architects_Daughter'] text-[33.732px] leading-[49.193px] text-black">
                    Let&apos;s create something remarkable together.
                  </h3>
                </div>

                {/* Form Fields & Submit Button */}
                <form
                  ref={formRef}
                  id="desktop-contact-form"
                  action="https://formspree.io/f/mzerwzko"
                  method="POST"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="absolute left-0 top-[204.01px] w-full h-[310px] z-10 pointer-events-auto"
                  data-node-id="649:1255"
                >
                  <div className="absolute left-[111px] top-0 w-[385px] h-[230px] flex flex-col justify-between">
                    {/* Name (node 649:1256 / 649:1257) */}
                    <div className="w-full">
                      <input
                        type="text"
                        name="name"
                        required
                        placeholder="Name"
                        className="w-full bg-transparent border-none outline-none font-['Almarena_Neue'] text-[18px] leading-[30px] text-black placeholder-[#909090] p-0"
                      />
                      <img src="/assets/line-8.svg" alt="" className="w-full mt-[4px] block pointer-events-none" />
                    </div>

                    {/* Email (node 649:1258 / 649:1259) */}
                    <div className="w-full">
                      <input
                        type="email"
                        name="email"
                        required
                        placeholder="Email"
                        className="w-full bg-transparent border-none outline-none font-['Almarena_Neue'] text-[18px] leading-[30px] text-black placeholder-[#909090] p-0"
                      />
                      <img src="/assets/line-9.svg" alt="" className="w-full mt-[4px] block pointer-events-none" />
                    </div>

                    {/* Subject (node 649:1260 / 649:1261) */}
                    <div className="w-full">
                      <input
                        type="text"
                        name="subject"
                        placeholder="Subject"
                        className="w-full bg-transparent border-none outline-none font-['Almarena_Neue'] text-[18px] leading-[30px] text-black placeholder-[#909090] p-0"
                      />
                      <img src="/assets/line-9.svg" alt="" className="w-full mt-[4px] block pointer-events-none" />
                    </div>

                    {/* Message (Frame 67, node 649:1262) */}
                    <div className="w-full">
                      <input
                        type="text"
                        name="message"
                        required
                        placeholder="Message"
                        className="w-full bg-transparent border-none outline-none font-['Almarena_Neue'] text-[18px] leading-[30px] text-black placeholder-[#909090] p-0"
                      />
                      <img src="/assets/line-9.svg" alt="" className="w-full mt-[60px] block pointer-events-none" />
                    </div>
                  </div>

                  {errorMessage && (
                    <p className="absolute left-[111px] top-[232px] w-[385px] text-center text-xs text-red-600 font-['Almarena_Neue']">
                      {errorMessage}
                    </p>
                  )}

                  {/* Send Button (Component 32, node 708:1024 / 708:1026) */}
                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={isSubmitting}
                    className="absolute left-1/2 -translate-x-1/2 top-[251px] w-[228px] h-[48.231px] bg-[#c2f2d2] hover:bg-[#1fad4e] disabled:opacity-60 border-[0.365px] border-[#1fad4e] hover:border-[#c2f2d2] rounded-[21.923px] shadow-[0px_2.923px_7.308px_0px_rgba(0,0,0,0.3)] flex items-center justify-center font-['Almarena_Neue'] font-semibold text-[18.269px] leading-[32.885px] text-[#1fad4e] hover:text-[#c2f2d2] transition-all duration-200 cursor-pointer z-10 select-none"
                    data-node-id="708_1023"
                    data-cursor-key="contact-send-btn"
                  >
                    {isSubmitting ? "Sending..." : "Send"}
                  </button>
                </form>
              </>
            )}
          </div>

          {/* Decorative Pen Tool on top right of form (node 649:1269) */}
          <div
            className="absolute left-[551.68px] top-0 w-[153.89px] h-[153.89px] flex items-center justify-center pointer-events-none select-none"
            data-node-id="649:1269"
          >
            <div className="rotate-[-99.93deg] w-[132.94px] h-[132.94px]">
              <img
                src="/assets/pen-tool.png"
                alt="Pen tool illustration"
                className="w-full h-full object-contain pointer-events-none"
                draggable={false}
              />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function MobileContactFooter() {
  const formRef = useRef<HTMLFormElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSend = async () => {
    const form = formRef.current;
    if (!form) return;

    if (form.reportValidity && !form.reportValidity()) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const formData = new FormData(form);

    try {
      const response = await fetch("https://formspree.io/f/mzerwzko", {
        method: "POST",
        body: formData,
        headers: {
          Accept: "application/json",
        },
      });

      if (response.ok) {
        setIsSubmitted(true);
        form.reset();
      } else {
        const data = await response.json().catch(() => ({}));
        if (data && data.errors && data.errors.length > 0) {
          setErrorMessage(data.errors.map((err: any) => err.message).join(", "));
        } else {
          setErrorMessage("Oops! There was an issue submitting your message. Please try again.");
        }
      }
    } catch {
      setErrorMessage("Network error. Please try again or email prajapatikanak315@gmail.com directly.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <footer
      id="contact"
      className="relative w-full bg-transparent border-b border-black flex flex-col items-center pt-12 sm:pt-16"
    >
      {/* ─── 1. CONTACT FORM SCALLOPED CARD ─── */}
      <div className="w-full px-3 sm:px-6 flex justify-center mb-10 sm:mb-14 overflow-visible">
        <div
          data-reveal="scale"
          className="w-full max-w-[376px] sm:max-w-[440px] relative shrink-0 overflow-visible py-10 px-7 sm:px-11"
          data-cursor-key="contact-card"
        >
          {/* Green scalloped SVG card background stretched cleanly */}
          <img
            src="/assets/union-2.svg"
            alt="Contact card background"
            className="absolute inset-0 w-full h-full block pointer-events-none select-none object-fill"
            draggable={false}
          />

          {/* Card Content Overlay */}
          <div className="relative z-10 flex flex-col justify-center">
            {isSubmitted ? (
              <div className="w-full py-12 flex flex-col items-center justify-center text-center">
                <div className="w-[54px] h-[54px] rounded-full bg-[#1fad4e]/15 border border-[#1fad4e]/35 flex items-center justify-center mb-3">
                  <svg
                    width="26"
                    height="26"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#1fad4e"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <h3 className="font-['Architects_Daughter'] text-[30px] leading-snug text-black mb-2">
                  Thanks!
                </h3>
                <p className="font-['Almarena_Neue'] text-[16px] leading-[24px] text-black/80 max-w-[280px] mb-6">
                  The form was submitted successfully.
                </p>
                <button
                  type="button"
                  onClick={() => setIsSubmitted(false)}
                  className="px-5 h-[44px] bg-[#c2f2d2] hover:bg-[#1fad4e] border-[0.5px] border-[#1fad4e] rounded-full shadow-[0px_3px_8px_rgba(0,0,0,0.2)] flex items-center justify-center font-['Almarena_Neue'] font-semibold text-[15px] text-[#157a37] hover:text-white transition-all duration-200 cursor-pointer select-none active:scale-95"
                  data-cursor-key="contact-send-btn"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <>
                {/* Card Headline */}
                <div className="text-center select-none mb-4 px-2">
                  <h3 className="font-['Architects_Daughter'] text-[21px] sm:text-[25px] leading-[1.3] text-black">
                    Let&apos;s create something remarkable together.
                  </h3>
                </div>

                {/* Form Fields */}
                <form
                  ref={formRef}
                  action="https://formspree.io/f/mzerwzko"
                  method="POST"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="w-full flex flex-col gap-3"
                >
                  <div className="w-full group border-b border-black/25 focus-within:border-[#1fad4e] transition-colors">
                    <input
                      type="text"
                      name="name"
                      required
                      placeholder="Name"
                      className="w-full min-h-[42px] bg-transparent border-none outline-none font-['Almarena_Neue'] text-[16px] text-[#0f2918] placeholder-[#4a6b54] p-0"
                    />
                  </div>

                  <div className="w-full group border-b border-black/25 focus-within:border-[#1fad4e] transition-colors">
                    <input
                      type="email"
                      name="email"
                      required
                      placeholder="Email"
                      className="w-full min-h-[42px] bg-transparent border-none outline-none font-['Almarena_Neue'] text-[16px] text-[#0f2918] placeholder-[#4a6b54] p-0"
                    />
                  </div>

                  <div className="w-full group border-b border-black/25 focus-within:border-[#1fad4e] transition-colors">
                    <input
                      type="text"
                      name="subject"
                      placeholder="Subject"
                      className="w-full min-h-[42px] bg-transparent border-none outline-none font-['Almarena_Neue'] text-[16px] text-[#0f2918] placeholder-[#4a6b54] p-0"
                    />
                  </div>

                  <div className="w-full group border-b border-black/25 focus-within:border-[#1fad4e] transition-colors">
                    <input
                      type="text"
                      name="message"
                      required
                      placeholder="Message"
                      className="w-full min-h-[44px] bg-transparent border-none outline-none font-['Almarena_Neue'] text-[16px] text-[#0f2918] placeholder-[#4a6b54] p-0 pb-1"
                    />
                  </div>

                  {errorMessage && (
                    <p className="text-center text-[13.5px] text-red-700 font-['Almarena_Neue']">
                      {errorMessage}
                    </p>
                  )}

                  {/* Send Button */}
                  <div className="flex justify-center mt-2">
                    <button
                      type="button"
                      onClick={handleSend}
                      disabled={isSubmitting}
                      className="w-full max-w-[220px] h-[46px] bg-[#c2f2d2] hover:bg-[#1fad4e] disabled:opacity-60 border-[0.5px] border-[#1fad4e] hover:border-[#c2f2d2] rounded-full shadow-[0px_3px_8px_rgba(0,0,0,0.22)] flex items-center justify-center font-['Almarena_Neue'] font-semibold text-[17px] text-[#157a37] hover:text-white transition-all duration-200 cursor-pointer select-none active:scale-95"
                      data-cursor-key="contact-send-btn"
                    >
                      {isSubmitting ? "Sending..." : "Send"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>

          {/* Decorative Pen Tool - Floating smoothly */}
          <div className="absolute right-0 sm:right-2 -top-4 sm:-top-5 w-[64px] sm:w-[76px] h-[64px] sm:h-[76px] pointer-events-none select-none z-20 animate-gentle-float">
            <div className="w-full h-full rotate-[-100deg]">
              <img
                src="/assets/pen-tool.png"
                alt="Pen tool illustration"
                className="w-full h-full object-contain pointer-events-none"
                draggable={false}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ─── 2. PURPLE FOOTER CONTAINER (Mobile & Tablet) ─── */}
      <div className="w-full bg-[#8364fc] rounded-t-[32px] sm:rounded-t-[40px] px-6 sm:px-8 py-10 sm:py-14 flex flex-col items-center text-center gap-6 text-white overflow-hidden">
        {/* Devanagari "Kanak" Logo in White */}
        <div className="w-[210px] sm:w-[250px] h-[105px] sm:h-[125px] relative shrink-0">
          <img
            src="/assets/logo-vectorized-white.svg"
            alt="Kanak artistic signature logo"
            className="w-full h-full object-contain block pointer-events-none select-none"
            draggable={false}
          />
        </div>

        {/* Bio statement */}
        <p className="font-['Almarena_Neue'] text-[16.5px] sm:text-[18.5px] leading-[27px] text-white/95 max-w-[350px] select-none">
          Blending strategy, creativity, and user empathy into every experience I design.
        </p>

        {/* Download resume button */}
        <a
          id="resume"
          href="/Kanak-Resume.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full max-w-[320px] h-[48px] bg-white hover:bg-black border-[0.5px] border-black hover:border-white rounded-full shadow-[0px_4px_12px_rgba(0,0,0,0.22)] flex items-center justify-center font-['Almarena_Neue'] font-semibold text-[17px] text-black hover:text-white transition-all duration-200 cursor-pointer no-squiggle select-none active:scale-[0.98]"
          data-cursor-key="contact-resume-btn"
        >
          Download resume
        </a>
      </div>
    </footer>
  );
}

export default function ContactFooter() {
  return (
    <>
      <div className="hidden xl:block">
        <DesktopContactFooter />
      </div>
      <div className="xl:hidden">
        <MobileContactFooter />
      </div>
    </>
  );
}
