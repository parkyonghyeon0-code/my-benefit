"use client";

import { useState } from "react";
import benefitsData from "../data/benefits.json";

interface Benefit {
  id: string;
  title: string;
  region: string[];
  ageMin: number;
  ageMax: number;
  target: string;
  summary: string;
  deadline: string;
  applyUrl?: string;
}

const BENEFITS: Benefit[] = benefitsData;
const REGIONS = ["전체", "서울", "경기", "인천", "부산"];
const TARGETS = ["전체", "청년", "소상공인", "육아·가구", "구직자", "일반"];

export default function Home() {
  const [region, setRegion] = useState("전체");
  const [age, setAge] = useState("27");
  const [target, setTarget] = useState("전체");

  const filtered = BENEFITS.filter((item) => {
    const matchRegion =
      region === "전체" || item.region.includes("전국") || item.region.includes(region);
    const numAge = Number(age);
    const matchAge = !age || (numAge >= item.ageMin && numAge <= item.ageMax);
    const matchTarget = target === "전체" || item.target === target;
    return matchRegion && matchAge && matchTarget;
  });

  return (
    <main className="min-h-screen bg-slate-100 py-10 px-4 text-slate-900">
      <div className="max-w-3xl mx-auto space-y-8">
        <header className="text-center space-y-2">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            내 조건 맞춤 정부 지원금 찾기
          </h1>
          <p className="text-slate-600">
            원하는 조건 버튼을 누르면 지금 신청할 수 있는 혜택을 바로 걸러드립니다.
          </p>
        </header>

        <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-5">
          <div>
            <label className="block text-sm font-bold text-slate-800 mb-2">거주 지역</label>
            <div className="flex flex-wrap gap-2">
              {REGIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRegion(r)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                    region === r
                      ? "bg-blue-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800 mb-2">대상 그룹</label>
            <div className="flex flex-wrap gap-2">
              {TARGETS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTarget(t)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                    target === t
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800 mb-2">만 나이</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="예: 29"
                className="w-32 rounded-xl border-2 border-slate-200 px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setAge("")}
                className="px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-sm font-semibold transition cursor-pointer"
              >
                나이 무관
              </button>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold text-slate-800">
              조회 결과 <span className="text-blue-600">{filtered.length}건</span>
            </h2>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-500">
              선택한 조건에 맞는 지원금이 없습니다. 조건을 넓혀보세요.
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col gap-3 hover:border-blue-300 transition"
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-800">
                    {item.region.join(", ")}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800">
                    {item.target}
                  </span>
                  <span className="ml-auto text-slate-500">마감: {item.deadline}</span>
                </div>
                <h3 className="text-xl font-bold text-slate-900">{item.title}</h3>
                <p className="text-slate-600 text-sm leading-relaxed">{item.summary}</p>
                {item.applyUrl && (
                  <div className="pt-2 flex justify-end">
                    <a
                      href={item.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold shadow-sm hover:bg-emerald-700 transition"
                    >
                      공식 신청 페이지로 이동 →
                    </a>
                  </div>
                )}
              </div>
            ))
          )}
        </section>
      </div>
    </main>
  );
}