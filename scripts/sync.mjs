import fs from "node:fs";
import { GoogleGenAI, Type } from "@google/genai";

// 로컬 실행 시 .env.local 파일 자동 불러오기
try {
  process.loadEnvFile(".env.local");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const REGIONS = [
  "서울",
  "경기",
  "인천",
  "부산",
  "대구",
  "광주",
  "대전",
  "울산",
  "세종",
  "강원",
  "충북",
  "충남",
  "전북",
  "전남",
  "경북",
  "경남",
  "제주",
  "전국",
];

async function fetchGov24Services(page) {
  const envKey = (process.env.DATA_GO_KR_KEY || "").trim();
  const cleanKey = envKey.includes("%") ? decodeURIComponent(envKey) : envKey;

  const url = new URL("https://api.odcloud.kr/api/gov24/v3/serviceList");
  url.searchParams.set("page", String(page));
  url.searchParams.set("perPage", "30");
  url.searchParams.set("serviceKey", cleanKey);

  const res = await fetch(url);
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`공공데이터 API 오류 (${res.status}): ${errText}`);
  }
  const json = await res.json();
  return json.data || [];
}

function getServiceId(service) {
  const id =
    service["서비스ID"] ??
    service.serviceId ??
    service.serviceID ??
    service.svcId ??
    service.id;
  if (id === undefined || id === null || String(id).trim() === "") {
    throw new Error("공공데이터 응답에서 서비스ID를 찾을 수 없습니다.");
  }
  return String(id);
}

async function structureWithGemini(rawList) {
  const prompt = `
아래 한국 정부 지원금 원본 데이터를 웹앱 필터링용 JSON 배열로 변환해 줘.
- id: 원본 각 항목의 id 값을 변경하지 말고 그대로 사용
- region: 다음 표준 시도명만 포함하는 적용 지역 배열: ${REGIONS.join(", ")}.
  시·군·구나 별칭을 쓰지 말고 반드시 목록의 시도명으로 변환할 것.
  전국 대상이면 ["전국"]만 사용하고, 특정 지역 대상이면 해당 표준 시도명을 배열에 넣을 것.
  지역을 확인할 수 없으면 임의로 추측하지 말고 ["전국"]으로 지정할 것.
- ageMin, ageMax: 지원 가능 만 나이 숫자 (제한 없으면 0, 100)
- target: "청년", "소상공인", "육아·가구", "구직자", "일반" 중 가장 가까운 1개
- summary: 핵심 지원 금액과 조건을 한 줄로 요약
- deadline: 신청 기한 요약 (예: "상시 신청", "2026-12-31")
- applyUrl: 원본의 상세조회URL (없으면 빈 문자열)

원본 데이터:
${JSON.stringify(rawList)}
`;

  let response;
  const models = ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"];
  for (const model of models) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        response = await ai.models.generateContent({
          model,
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
                  region: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING, enum: REGIONS },
                  },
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
        break;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        const statusCode = Number(err?.status ?? err?.statusCode);
        console.error(`${model} 요청 실패: ${errorMessage}`);

        if ((statusCode === 429 || statusCode === 503) && attempt < 3) {
          console.log(`${statusCode} 오류: 5초 후 재시도합니다 (${attempt}/3).`);
          await new Promise((resolve) => setTimeout(resolve, 5000));
          continue;
        }
        break;
      }
    }
    if (response) break;
  }
  if (!response) {
    throw new Error("모든 Gemini 모델 요청에 실패했습니다. 각 모델의 오류 로그를 확인하세요.");
  }
  return JSON.parse(response.text);
}

async function main() {
  console.log("1. 공공데이터포털에서 지원금 목록을 가져오는 중...");
  const rawPages = await Promise.all([fetchGov24Services(1), fetchGov24Services(2)]);
  const existing = fs.existsSync("data/benefits.json")
    ? JSON.parse(fs.readFileSync("data/benefits.json", "utf-8"))
    : [];
  if (!Array.isArray(existing)) {
    throw new Error("data/benefits.json 형식이 배열이 아닙니다.");
  }

  const knownIds = new Set(existing.map((item) => String(item.id)));
  const newServices = [];
  for (const service of rawPages.flat()) {
    const id = getServiceId(service);
    if (knownIds.has(id)) continue;
    knownIds.add(id);
    newServices.push({ ...service, id });
  }

  console.log(`-> 신규 ${newServices.length}건 확인. Gemini로 15건씩 구조화 중...`);
  fs.mkdirSync("data", { recursive: true });
  const structured = [];
  for (let index = 0; index < newServices.length; index += 15) {
    const batch = newServices.slice(index, index + 15);
    const result = await structureWithGemini(batch);
    if (!Array.isArray(result) || result.length !== batch.length) {
      throw new Error(`Gemini 응답 건수가 원본과 일치하지 않습니다 (${batch.length}건 요청).`);
    }

    const expectedIds = new Set(batch.map((service) => service.id));
    const returnedIds = new Set();
    for (const item of result) {
      const id = String(item.id);
      if (!expectedIds.has(id) || returnedIds.has(id)) {
        throw new Error(`Gemini 응답에 요청하지 않은 서비스ID가 포함되어 있습니다: ${item.id}`);
      }
      returnedIds.add(id);
    }
    if (returnedIds.size !== expectedIds.size) {
      throw new Error("Gemini 응답에서 일부 서비스ID가 누락되었습니다.");
    }
    structured.push(...result);
    fs.writeFileSync(
      "data/benefits.json",
      JSON.stringify([...existing, ...structured], null, 2),
      "utf-8",
    );
    console.log(`-> ${structured.length}/${newServices.length}건 저장 완료.`);
  }

  const merged = [...existing, ...structured];
  fs.writeFileSync("data/benefits.json", JSON.stringify(merged, null, 2), "utf-8");
  console.log(`2. 완료! data/benefits.json에 신규 ${structured.length}건을 추가해 총 ${merged.length}건 저장했습니다.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});