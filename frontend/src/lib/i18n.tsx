"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type Lang = "en" | "bn";

const DICTIONARY: Record<Lang, Record<string, string>> = {
  en: {
    formProfileInput: "Player Profile Input",
    formAutofill: "Auto-fill from Existing Player (Optional)",
    formAutofillPlaceholder: "Type a name (e.g. Babar Azam, Shakib)...",
    formCountry: "Country",
    formBatting: "Batting Style",
    formBowling: "Bowling Style",
    formAge: "Age (10–80, blank = unknown)",
    formGender: "Gender",
    formBatUnknown: "Unknown / None",
    formBowlNone: "None / Does Not Bowl",
    formMale: "Male (m)",
    formFemale: "Female (f)",
    predictButton: "Predict Playing Role",
    predictLoading: "Consulting Third Umpire...",
    predictedRole: "PREDICTED ROLE",
    confidence: "Confidence",
    classProbabilities: "Class Probabilities (%)",
    closeCall: "Close call: {second} is only {gap} points behind.",
    tabSingle: "Single Profile",
    tabBatch: "Batch CSV",
    brandTag: "Cricket Role Intelligence",
    navHome: "Home",
    navPredict: "Role Predictor",
    navPlayers: "Explorer",
    navCompare: "Compare",
    navSquad: "Squad Builder",
    navScout: "Talent Scout",
    navInsights: "Insights",
    navAssistant: "Assistant",
    navApiDocs: "API Docs",
    navMore: "More",
    heroTitle: "Decode Every Cricketer's Role Under the Floodlights",
    heroSubtitle:
      "Explore 19,109 real players across 104 countries, predict playing roles with CatBoost + TreeSHAP, build balanced XIs, and scout pro lookalikes — powered strictly by profile attributes.",
    searchPlaceholder: "Search players by name, country, or bowling style (e.g. Shakib, Babar, legbreak)...",
    searchAction: "Explore",
    statPlayers: "Players Indexed",
    statCountries: "Countries",
    statAccuracy: "4-Role Accuracy",
    statRocAuc: "Macro ROC AUC",
    honestModelNotice:
      "Model Transparency: Trained strictly on profile attributes (batting/bowling style, age, gender, country) with NO match stats (no runs or wickets). Test accuracy is 39.2% across 4 roles (majority baseline 32.9%, random 25%), with 0.661 macro ROC AUC (0.760 for Wicketkeepers).",
    predictTitle: "Role Predictor",
    predictSubtitle: "Enter a player profile or pick an existing cricketer to see CatBoost probabilities and TreeSHAP explanations.",
    explorerTitle: "Player Explorer",
    explorerSubtitle: "Browse, filter, and sort 19,109 Sportmonks & ESPNcricinfo players.",
    compareTitle: "Player Compare",
    compareSubtitle: "Overlay 2 to 3 players side-by-side across role probabilities and profile attributes.",
    squadTitle: "Squad Builder XI",
    squadSubtitle: "Drag and drop 11 players onto the pitch for live role-balance scoring and replacement suggestions.",
    scoutTitle: "Talent Scout",
    scoutSubtitle: "Enter your amateur cricket profile to discover your best-fit role and closest pro lookalikes.",
    insightsTitle: "Model & Dataset Insights",
    insightsSubtitle: "Interactive dataset breakdowns alongside all 12 classifiers from the CSE422 notebook.",
    assistantTitle: "Cricket Assistant",
    assistantSubtitle: "Ask questions grounded strictly in PitchIQ's database and CatBoost model via tool calling.",
    apiDocsTitle: "Developer API Docs",
    apiDocsSubtitle: "Versioned REST API under /api/v1 with Swagger docs, rate limiting, and optional API-key auth.",
    exportCard: "Download Player Card PNG",
    loading: "Warming up the pitch...",
    noResults: "No matching players found.",
  },
  bn: {
    formProfileInput: "খেলোয়াড়ের প্রোফাইল",
    formAutofill: "বিদ্যমান খেলোয়াড় থেকে পূরণ করুন (ঐচ্ছিক)",
    formAutofillPlaceholder: "নাম লিখুন (যেমন বাবর আজম, সাকিব)...",
    formCountry: "দেশ",
    formBatting: "ব্যাটিং স্টাইল",
    formBowling: "বোলিং স্টাইল",
    formAge: "বয়স (১০–৮০, খালি = অজানা)",
    formGender: "লিঙ্গ",
    formBatUnknown: "অজানা / নেই",
    formBowlNone: "নেই / বল করেন না",
    formMale: "পুরুষ (m)",
    formFemale: "নারী (f)",
    predictButton: "খেলার ভূমিকা অনুমান করুন",
    predictLoading: "থার্ড আম্পায়ারের সিদ্ধান্তের অপেক্ষা...",
    predictedRole: "অনুমিত ভূমিকা",
    confidence: "আস্থা",
    classProbabilities: "ভূমিকা অনুযায়ী সম্ভাবনা (%)",
    closeCall: "কাছাকাছি সিদ্ধান্ত: {second} মাত্র {gap} পয়েন্ট পিছিয়ে।",
    tabSingle: "একক প্রোফাইল",
    tabBatch: "ব্যাচ CSV",
    brandTag: "ক্রিকেট রোল ইন্টেলিজেন্স",
    navHome: "হোম",
    navPredict: "রোল প্রেডিক্টর",
    navPlayers: "খেলোয়াড়",
    navCompare: "তুলনা",
    navSquad: "একাদশ বিল্ডার",
    navScout: "ট্যালেন্ট স্কাউট",
    navInsights: "ইনসাইটস",
    navAssistant: "অ্যাসিস্ট্যান্ট",
    navApiDocs: "এপিআই ডক্স",
    navMore: "আরও",
    heroTitle: "ফ্লাডলাইটের নিচে প্রতিটি ক্রিকেটারের ভূমিকা বিশ্লেষণ করুন",
    heroSubtitle:
      "১০৪টি দেশের ১৯,১০৯ জন ক্রিকেটার খুঁজুন, CatBoost ও TreeSHAP দিয়ে রোল অনুমান করুন, ভারসাম্যপূর্ণ একাদশ সাজান এবং প্রো খেলোয়াড়দের সাথে মিল খুঁজুন।",
    searchPlaceholder: "নাম, দেশ বা বোলিং স্টাইল দিয়ে খুঁজুন (যেমন: Shakib, Bangladesh, legbreak)...",
    searchAction: "খুঁজুন",
    statPlayers: "মোট খেলোয়াড়",
    statCountries: "দেশসমূহ",
    statAccuracy: "৪-রোল অ্যাকুরেসি",
    statRocAuc: "ম্যাক্রো ROC AUC",
    honestModelNotice:
      "মডেল স্বচ্ছতা: এই মডেলটি শুধুমাত্র প্রোফাইল তথ্যের (ব্যাটিং/বোলিং স্টাইল, বয়স, লিঙ্গ, দেশ) ওপর প্রশিক্ষিত — কোনো ম্যাচ স্ট্যাট (রান বা উইকেট) নেই। ৪টি রোলে টেস্ট অ্যাকুরেসি ৩৯.২% (বেসলাইন ৩২.৯%), ম্যাক্রো ROC AUC ০.৬৬১।",
    predictTitle: "রোল প্রেডিক্টর",
    predictSubtitle: "প্রোফাইল লিখুন বা বিদ্যমান খেলোয়াড় বেছে নিয়ে CatBoost সম্ভাবনা ও TreeSHAP ব্যাখ্যা দেখুন।",
    explorerTitle: "খেলোয়াড় এক্সপ্লোরার",
    explorerSubtitle: "১৯,১০৯ জন Sportmonks ও ESPNcricinfo খেলোয়াড় ফিল্টার ও সার্চ করুন।",
    compareTitle: "খেলোয়াড় তুলনা",
    compareSubtitle: "২ থেকে ৩ জন খেলোয়াড়ের রোল সম্ভাবনা ও প্রোফাইল পাশাপাশি তুলনা করুন।",
    squadTitle: "একাদশ (XI) বিল্ডার",
    squadSubtitle: "পিচে ১১ জন খেলোয়াড় সাজিয়ে লাইভ ব্যালেন্স স্কোর ও বিকল্প পরামর্শ দেখুন।",
    scoutTitle: "ট্যালেন্ট স্কাউট",
    scoutSubtitle: "আপনার নিজের ক্রিকেট প্রোফাইল দিয়ে সেরা রোল ও কাছাকাছি প্রো খেলোয়াড় খুঁজুন।",
    insightsTitle: "মডেল ও ডেটা ইনসাইটস",
    insightsSubtitle: "ইন্টারেক্টিভ চার্ট এবং CSE422 নোটবুকের ১২টি মডেলের তুলনামূলক ফলাফল।",
    assistantTitle: "ক্রিকেট অ্যাসিস্ট্যান্ট",
    assistantSubtitle: "PitchIQ ডেটাবেস ও মডেলের তথ্যের ভিত্তিতে এআই অ্যাসিস্ট্যান্টকে প্রশ্ন করুন।",
    apiDocsTitle: "ডেভেলপার এপিআই ডক্স",
    apiDocsSubtitle: "/api/v1 এর অধীনে REST API ডকুমেন্টেশন, কোড স্নিপেট ও Swagger UI।",
    exportCard: "প্লেয়ার কার্ড PNG ডাউনলোড",
    loading: "পিচ প্রস্তুত হচ্ছে...",
    noResults: "কোনো খেলোয়াড় পাওয়া যায়নি।",
  },
};

interface I18nCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nCtx>({
  lang: "en",
  setLang: () => {},
  toggleLang: () => {},
  t: (k) => k,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const saved = localStorage.getItem("pitchiq-lang");
    if (saved === "en" || saved === "bn") setLangState(saved);
  }, []);

  // Keep <html lang> in sync so screen readers and fonts use the right language.
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("pitchiq-lang", l);
  };

  const toggleLang = () => setLang(lang === "en" ? "bn" : "en");
  const t = (key: string) => DICTIONARY[lang][key] || DICTIONARY.en[key] || key;

  return (
    <I18nContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export const useI18n = () => useContext(I18nContext);
