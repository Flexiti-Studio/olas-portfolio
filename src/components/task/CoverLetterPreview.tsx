"use client";

import React from "react";

export interface LetterContact {
  name?: string;
  email?: string;
  phone?: string;
  location?: string;
  portfolio?: string;
  linkedin?: string;
  github?: string;
}

export default function CoverLetterPreview({ content, contact }: { content: string; contact?: LetterContact }) {
  if (!content) return null;
  const links = [contact?.portfolio, contact?.linkedin, contact?.github].filter((url): url is string => Boolean(url));

  return (
    <div className="w-full max-w-[850px] mx-auto bg-white text-black p-10 font-sans text-[14px] leading-relaxed shadow-sm min-h-[1056px]">
      {contact?.name && (
        <div className="border-b border-[#1a3f7a] pb-3 mb-6 text-[12px]">
          <div className="text-[22px] font-bold">{contact.name}</div>
          <div>{[contact.email, contact.phone, contact.location].filter(Boolean).join(" | ")}</div>
          {links.map((url) => (
            <a key={url} href={url} className="block text-blue-700 underline break-all">{url}</a>
          ))}
        </div>
      )}
      <div
        className="whitespace-pre-wrap [&_p]:mb-4"
        dangerouslySetInnerHTML={{ __html: content }}
      />
    </div>
  );
}
