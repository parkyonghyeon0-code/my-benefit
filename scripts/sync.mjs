import fs from "node:fs";
import { GoogleGenAI, Type } from "@google/genai";

// 로컬 실행 시 .env.local 파일 자동 불러오기
try {
  process.loadEnvFile(".env.local");
} catch {}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function fetchGov24Services() {
  const url = new URL("https://api.odcloud.kr/api/gov24/v3/serviceList");
  url.searchParams.set("page", "1");
  url.searchParams.set("perPage", "10");
  url.searchParams.set("serviceKey", process.env.DATA_GO_KR_KEY);

  const res = await fetch(url);
  if (!res.ok) throw new Error(`공공데이터 API 오류: ${res.status}`);
  const json = await res.json();
  return json.data || [];
}

async function structureWithGemini(rawList) {
  const prompt = `
아래 한국 정부 지원금 원본 데이터를 웹앱 필터링용 JSON 배열로 변환해 줘.
- region: 적용 지역 배열 (전국이면 ["전국"], 특정 시도면 ["서울"], ["경기"] 등 간단히)
- ageMin, ageMax: 지원 가능 만 나이 숫자 (제한 없으면 0, 100)
- target: "청년", "소상공인", "육아·가구", "구직자", "일반" 중 가장 가까운 1개
- summary: 핵심 지원 금액과 조건을 한 줄로 요약
- deadline: 신청 기한 요약 (예: "상시 신청", "2026-12-31")
- applyUrl: 원본의 상세조회URL (없으면 빈 문자열)

원본 데이터:
${JSON.stringify(rawList)}
`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING },
            region: { type: Type.ARRAY, items: { type: Type.STRING } },
            ageMin: { type: Type.INTEGER },
            ageMax: { type: Type.INTEGER },
            target: { type: Type.STRING },
            summary: { type: Type.STRING },
            deadline: { type: Type.STRING },
            applyUrl: { type: Type.STRING },
          },
          required: ["id", "title", "region", "ageMin", "ageMax", "target", "summary", "deadline", "applyUrl"],
        },
      },
    },
  });

  return JSON.parse(response.text);
}

async function main() {
  console.log("1. 공공데이터포털에서 지원금 목록을 가져오는 중...");
  const rawList = await fetchGov24Services();
  console.log(`-> ${rawList.length}건 수집 완료. Gemini로 구조화 중...`);

  const structured = await structureWithGemini(rawList);
  fs.mkdirSync("data", { recursive: true });
  fs.writeFileSync("data/benefits.json", JSON.stringify(structured, null, 2), "utf-8");
  console.log(`2. 완료! data/benefits.json에 ${structured.length}건 저장되었습니다.`);
}

main().catch(console.error);