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
      className="relative w-full bg-transparent pt-6 sm:pt-10 pb-0 flex flex-col items-center"
    >
      {/* Solid Purple Rounded-Top Footer Shell wrapping the nested Mint Contact Card */}
      <div className="w-full max-w-[520px] bg-[#8364fc] rounded-t-[32px] pt-8 sm:pt-10 px-4 sm:px-6 pb-8 sm:pb-10 flex flex-col items-center">
        {/* 1. White Signature Logo */}
        <div data-reveal="scale" className="w-[152px] sm:w-[180px] h-[72px] sm:h-[84px] mb-2">
          <img
            src="/assets/logo-vectorized-white.svg"
            alt="Kanak artistic signature logo"
            className="w-full h-full object-contain block pointer-events-none select-none"
            draggable={false}
          />
        </div>

        {/* 2. White Bio Tagline */}
        <p
          data-reveal
          className="font-['Almarena_Neue'] font-normal text-[14px] sm:text-[15.5px] leading-[1.45] text-center text-white max-w-[300px] mb-5 select-none"
        >
          Blending strategy, creativity, and user empathy into every experience I design.
        </p>

        {/* 3. Full-Width Download Resume Button */}
        <a
          id="resume"
          href="/Kanak-Resume.pdf"
          target="_blank"
          rel="noopener noreferrer"
          data-reveal="scale"
          className="w-full max-w-[356px] h-[46px] bg-white hover:bg-black border border-black hover:border-white rounded-full shadow-[0px_4px_12px_rgba(0,0,0,0.22)] flex items-center justify-center font-['Almarena_Neue'] font-semibold text-[16px] text-black hover:text-white transition-all duration-200 cursor-pointer no-squiggle select-none active:scale-95 mb-6"
          data-cursor-key="contact-resume-btn"
        >
          Download resume
        </a>

        {/* 4. Nested Mint-Green Scalloped Contact Card (8-arch Boolean Union top + rounded bottom matching Figma PDF) */}
        <div
          data-reveal="scale"
          className="w-full max-w-[356px] sm:max-w-[376px] relative pt-[12px]"
          data-cursor-key="contact-card"
        >
          {/* 8 Smooth Overlapping Circular Arches (Figma Boolean Union style top scallop) */}
          <div
            className="w-full flex items-center justify-between -mb-[24px] px-[2px] pointer-events-none select-none"
            aria-hidden="true"
          >
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="flex-1 aspect-square rounded-full bg-[#c2f2d2] -mx-[3px]"
              />
            ))}
          </div>

          {/* Straight-Sided + Rounded-Bottom Mint Card Surface */}
          <div className="relative z-10 bg-[#c2f2d2] rounded-b-[26px] rounded-t-[10px] px-5 sm:px-6 pt-6 pb-7">
            {isSubmitted ? (
              <div className="w-full py-10 flex flex-col items-center justify-center text-center">
                <div className="w-[52px] h-[52px] rounded-full bg-[#1fad4e]/15 border border-[#1fad4e]/35 flex items-center justify-center mb-3">
                  <svg
                    width="24"
                    height="24"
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
                <h3 className="font-['Architects_Daughter'] text-[28px] leading-snug text-black mb-1.5">
                  Thanks!
                </h3>
                <p className="font-['Almarena_Neue'] text-[15px] leading-[22px] text-black/80 max-w-[260px] mb-5">
                  The form was submitted successfully.
                </p>
                <button
                  type="button"
                  onClick={() => setIsSubmitted(false)}
                  className="px-5 h-[42px] bg-[#b4edd0] hover:bg-[#1fad4e] border border-[#1fad4e]/50 rounded-full flex items-center justify-center font-['Almarena_Neue'] font-semibold text-[14.5px] text-[#157a37] hover:text-white transition-all duration-200 cursor-pointer active:scale-95"
                  data-cursor-key="contact-send-btn"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <>
                <h3 className="font-['Almarena_Neue'] font-normal text-[13.5px] sm:text-[14px] leading-[1.35] text-[#22442e] max-w-[240px] mb-4 select-none">
                  Let&apos;s create something remarkable together.
                </h3>

                <form
                  ref={formRef}
                  action="https://formspree.io/f/mzerwzko"
                  method="POST"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="w-full flex flex-col gap-2.5"
                >
                  <input
                    type="text"
                    name="name"
                    required
                    placeholder="Name"
                    className="w-full h-[38px] px-3.5 rounded-[9px] bg-[#d6f8e2] border border-black/[0.06] focus:border-[#1fad4e] focus:bg-[#e5fbec] outline-none font-['Almarena_Neue'] text-[14px] text-[#112e1b] placeholder-[#5e806a] transition-colors"
                  />

                  <input
                    type="email"
                    name="email"
                    required
                    placeholder="Email"
                    className="w-full h-[38px] px-3.5 rounded-[9px] bg-[#d6f8e2] border border-black/[0.06] focus:border-[#1fad4e] focus:bg-[#e5fbec] outline-none font-['Almarena_Neue'] text-[14px] text-[#112e1b] placeholder-[#5e806a] transition-colors"
                  />

                  <input
                    type="text"
                    name="subject"
                    placeholder="Subject"
                    className="w-full h-[38px] px-3.5 rounded-[9px] bg-[#d6f8e2] border border-black/[0.06] focus:border-[#1fad4e] focus:bg-[#e5fbec] outline-none font-['Almarena_Neue'] text-[14px] text-[#112e1b] placeholder-[#5e806a] transition-colors"
                  />

                  <textarea
                    name="message"
                    required
                    placeholder="Message"
                    rows={4}
                    className="w-full h-[96px] p-3.5 rounded-[9px] bg-[#d6f8e2] border border-black/[0.06] focus:border-[#1fad4e] focus:bg-[#e5fbec] outline-none font-['Almarena_Neue'] text-[14px] text-[#112e1b] placeholder-[#5e806a] resize-none transition-colors"
                  />

                  {errorMessage && (
                    <p className="text-center text-[13px] text-red-700 font-['Almarena_Neue']">
                      {errorMessage}
                    </p>
                  )}

                  <div className="flex justify-center mt-2">
                    <button
                      type="button"
                      onClick={handleSend}
                      disabled={isSubmitting}
                      className="w-[152px] h-[36px] bg-[#b4e8cb] hover:bg-[#1fad4e] disabled:opacity-60 border border-[#6ca886] hover:border-[#c2f2d2] rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.12)] flex items-center justify-center font-['Almarena_Neue'] font-medium text-[14.5px] text-[#174d29] hover:text-white transition-all duration-200 cursor-pointer select-none active:scale-95"
                      data-cursor-key="contact-send-btn"
                    >
                      {isSubmitting ? "Sending..." : "Send"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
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
