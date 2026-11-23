/* 하코다테 여행 — 앱 로직
   · 지도 + 일정 시트를 한 화면에 (peek 3행 / 끌어올리면 전체)
   · 맛집·명소 카테고리는 단일 선택 필터 (누르면 그 카테고리만 표시)
   · 교통 탭: 대중교통 vs 택시 비교 + 다른 플랜
   · 체크리스트 탭: localStorage로 체크 상태 저장
   ※ 좌표는 지도 표시용 대략값입니다. 길찾기는 구글맵에서 다시 확인하세요.
*/
(function () {
'use strict';

/* 자주 쓰는 장소 좌표 */
var P = {
  icn:   { lat:37.4492,  lng:126.4510 },   // 인천공항 T1
  hkd:   { lat:41.7700,  lng:140.8219 },   // 하코다테 공항
  hotel: { lat:41.7613,  lng:140.7162 },   // Hotel enoe Hakodate (호라이초 22-15)
  juji:  { lat:41.7656,  lng:140.7140 },   // 주지가이 정류장
  ekimae:{ lat:41.7732,  lng:140.7273 },   // 하코다테에키마에 정류장
  asaichi:{lat:41.7727,  lng:140.7247 },   // 하코다테 아침시장
  daimon:{ lat:41.7724,  lng:140.7284 },   // 다이몬요코초
  gtower:{ lat:41.7944,  lng:140.7538 },   // 고료카쿠 타워
  gpark: { lat:41.7969,  lng:140.7570 },   // 고료카쿠 공원
  hachi: { lat:41.7628,  lng:140.7109 },   // 하치만자카
  church:{ lat:41.7612,  lng:140.7083 },   // 하코다테 하리스토스 정교회
  rope:  { lat:41.7600,  lng:140.7125 },   // 로프웨이 산로쿠역
  summit:{ lat:41.7594,  lng:140.7042 },   // 하코다테산 정상 전망대
  renga: { lat:41.7667,  lng:140.7175 },   // 가네모리 아카렌가 창고
  tree:  { lat:41.7674,  lng:140.7182 },   // 크리스마스 판타지 트리 (창고 앞 바다)
  bay:   { lat:41.7678,  lng:140.7195 },   // 베이 지역
  yuno:  { lat:41.7793,  lng:140.7896 },   // 유노카와 온천
  trap:  { lat:41.7930,  lng:140.8290 },   // 트라피스틴 수도원
  luckyG:{ lat:41.7895,  lng:140.7530 }    // 럭키 피에로 (고료카쿠 근처)
};
function at(key, o){ o.lat = P[key].lat; o.lng = P[key].lng; return o; }

var DATA = {
  days: [
    { id:1, color:"#1F4E79", theme:"출국 · 크리스마스 판타지", date:"12/18 (금)", iso:"2026-12-18",
      weather:"눈 잦음 · 일몰 16시쯤 · 최저 -4°C / 최고 3°C (평년)",
      memo:"공항에서 호텔까지는 택시가 편함", stops:[
      at('icn',   { t:"11:00", name:"인천공항 T1 도착 · 수속 · 면세", g:"Incheon International Airport Terminal 1", cat:"이동" }),
      at('icn',   { t:"12:00", name:"공항에서 점심", cat:"식사" }),
      at('icn',   { t:"13:10", name:"인천(ICN) 출발 · 7C1513", cat:"이동", note:"비행 2시간 20분" }),
      at('hkd',   { t:"15:30", name:"하코다테(HKD) 도착 · 입국", g:"Hakodate Airport", cat:"이동" }),
      at('hotel', { t:"16:00", name:"호텔 체크인 · Hotel enoe Hakodate", g:"Hotel enoe Hakodate", cat:"이동",
                    move:"택시 20~25분 · 3,000~4,000엔  /  셔틀버스 → 호라이초 정류장 약 30분 · 700엔",
                    note:"호라이초 22-15 · 호라이초 정류장 바로 앞" }),
      at('renga', { t:"17:00", name:"아카렌가 창고 산책 · 창고 상점 구경", g:"Kanemori Red Brick Warehouse", cat:"쇼핑", move:"도보 10분" }),
      at('tree',  { t:"18:00", name:"크리스마스 판타지 — 점등 + 불꽃놀이", g:"Hakodate Christmas Fantasy", cat:"관광",
                    note:"18:00 점등 + 불꽃놀이 · 18:30 프리미엄 레드 트리 · 스프바 (700엔)" }),
      at('bay',   { t:"19:00", name:"저녁: 하코다테 시오라멘", cat:"식사", note:"맛집 탭 '식사' 참고" }),
      at('bay',   { t:"20:00", name:"베이 지역 야경 산책 · 20:30 레드 트리", cat:"관광" }),
      at('hotel', { t:"21:00", name:"숙소 복귀 · 휴식", cat:"휴식", move:"도보 10분" }),
      at('hotel', { alt:true, t:"", name:"눈이 많이 오면", cat:"쇼핑", note:"크리스마스 판타지는 짧게 보고 창고 안에서 쇼핑 · 저녁" })
    ]},
    { id:2, color:"#2C6E8F", theme:"하코다테 종일 · 야경", date:"12/19 (토)", iso:"2026-12-19",
      weather:"눈 잦음 · 일몰 16시쯤 · 최저 -4°C / 최고 3°C (평년)",
      memo:"토요일 흐리면 로프웨이를 금요일 17시로 당기기", stops:[
      at('hotel',  { t:"08:00", name:"기상 · 주지가이 정류장으로", cat:"이동", note:"정류장까지 도보 5분 · 전차 3번 넘게 타면 1일권이 이득" }),
      at('asaichi',{ t:"09:00", name:"하코다테 아침시장 · 덮밥", g:"Hakodate Morning Market", cat:"식사",
                     move:"주지가이 → 전차 → 하코다테에키마에 약 5분 · 200~260엔  /  택시 5분 · 1,000엔 안팎",
                     note:"연어 · 이쿠라 · 참치 덮밥" }),
      at('gtower', { t:"10:00", name:"고료카쿠 타워 전망대", g:"Goryokaku Tower", cat:"관광",
                     move:"하코다테에키마에 → 전차 → 고료카쿠코엔마에 → 도보 10분 (약 25분)  /  택시 10분 · 1,500엔 안팎",
                     note:"눈 덮인 별 모양 성곽" }),
      at('gpark',  { t:"11:00", name:"고료카쿠 공원 산책", g:"Goryokaku Park", cat:"관광" }),
      at('luckyG', { t:"12:00", name:"점심: 럭키 피에로 버거 또는 근처 카페", g:"Lucky Pierrot Goryokaku", cat:"식사" }),
      at('hachi',  { t:"13:00", name:"하치만자카 언덕", g:"Hachimanzaka Slope", cat:"관광",
                     move:"고료카쿠코엔마에 → 전차 → 주지가이 약 20분  /  택시 15분 · 1,500~2,000엔" }),
      at('church', { t:"14:00", name:"모토마치 교회들 산책 · 카페에서 쉬기", g:"Hakodate Orthodox Church", cat:"관광" }),
      at('rope',   { t:"15:30", name:"하코다테산 로프웨이 탑승", g:"Mount Hakodate Ropeway", cat:"관광", note:"호텔에서 도보 10분" }),
      at('summit', { t:"16:00", name:"정상에서 일몰 → 야경", g:"Mount Hakodate Observatory", cat:"관광", note:"핫팩 필수" }),
      at('hotel',  { t:"17:00", name:"하산 · 숙소에서 잠깐 휴식", cat:"휴식" }),
      at('daimon', { t:"18:00", name:"저녁: 다이몬요코초 (포장마차 골목)", g:"Daimon Yokocho", cat:"식사",
                     move:"도보 15~20분 또는 전차 (주지가이 → 하코다테에키마에)  /  택시 5분" }),
      at('bay',    { t:"19:00", name:"베이 지역 바 또는 로컬 맥주집 · 트리 구경", cat:"나이트라이프" }),
      at('hotel',  { t:"20:00", name:"숙소 복귀 · 휴식", cat:"휴식" }),
      at('renga',  { alt:true, t:"", name:"날씨 흐리면: 가네모리 창고 · 카페", cat:"쇼핑", note:"로프웨이는 금요일 17시로 당기기" }),
      at('yuno',   { alt:true, t:"", name:"저녁 유노카와 온천 (대중교통 플랜)", g:"Yunokawa Onsen", cat:"휴식", note:"하산 → 주지가이 → 전차 2계통 약 30분 · 료칸 당일 입욕 + 저녁" })
    ]},
    { id:3, color:"#5B4E8C", theme:"온천 · 귀국", date:"12/20 (일)", iso:"2026-12-20",
      weather:"눈 잦음 · 일몰 16시쯤 · 최저 -4°C / 최고 3°C (평년)",
      memo:"길이 얼어 있으니 미끄럼 방지 신발 · 아이젠 챙기기", stops:[
      at('hotel', { t:"08:00", name:"느긋한 아침 · 호텔 조식 또는 근처 카페", cat:"식사", note:"호텔 조식 1인 2,800엔" }),
      at('hotel', { t:"10:00", name:"짐 정리 · 체크아웃", cat:"이동", note:"11:00까지" }),
      at('yuno',  { t:"11:00", name:"유노카와 온천으로 이동", g:"Yunokawa Onsen", cat:"이동",
                    move:"택시 약 20분 · 2,500~3,000엔  /  전차 2계통 약 30분 · 200~260엔 (짐 들고)" }),
      at('yuno',  { t:"12:00", name:"점심: 유노카와 근처", cat:"식사" }),
      at('yuno',  { t:"13:00", name:"료칸 당일 입욕 (노천탕)", cat:"휴식" }),
      at('yuno',  { t:"14:00", name:"온천 · 휴식", cat:"휴식" }),
      at('hkd',   { t:"15:00", name:"공항 이동 · 수속", g:"Hakodate Airport", cat:"이동",
                    move:"택시 약 10분 · 1,500~2,000엔  /  노선버스 96계통 10분 남짓 (배차 적음)" }),
      at('hkd',   { t:"16:30", name:"하코다테(HKD) 출발 · 7C1514", cat:"이동", note:"비행 3시간" }),
      at('icn',   { t:"19:30", name:"인천 T1 도착", g:"Incheon International Airport Terminal 1", cat:"이동" }),
      at('trap',  { alt:true, t:"", name:"트라피스틴 수도원 (택시 플랜)", g:"Trappistine Convent Hakodate", cat:"관광", note:"체크아웃 후 택시 약 30분 · 눈 덮인 정원 · 소프트아이스크림 · 겨울 운영시간 미리 확인" }),
      at('asaichi',{ alt:true, t:"", name:"오전에 아침시장 한 번 더", cat:"식사", note:"짐은 하코다테역 코인락커" })
    ]}
  ],

  /* 교통 비교 (구글시트 '교통' 탭) */
  transit: {
    note:"요금은 대략적인 추정 (대중교통은 1인, 택시는 1대 기준)",
    routes: [
      { d:"12/18(금)", r:"하코다테 공항 → 호텔",
        pub:"공항 셔틀버스 (하코다테 데이산 버스) → 호라이초 정류장 하차, 호텔 바로 앞\n약 30분 · 1인 700엔 (현금 또는 터치 결제)\n셔틀은 국내선 시간에 맞춰 다니니 도착 후 다음 차 시간 확인",
        taxi:"공항 택시 승강장 → 호텔\n20~25분 · 3,000~4,000엔" },
      { d:"12/19(토)", r:"호텔 → 하코다테 아침시장",
        pub:"주지가이 정류장 (도보 5분) → 전차 → 하코다테에키마에 하차\n약 5분 · 200~260엔", taxi:"약 5분 · 1,000엔 안팎" },
      { d:"12/19(토)", r:"아침시장 → 고료카쿠",
        pub:"하코다테에키마에 → 전차 → 고료카쿠코엔마에 하차 → 도보 10분\n약 25분 · 200~260엔", taxi:"약 10분 · 1,500엔 안팎" },
      { d:"12/19(토)", r:"고료카쿠 → 하치만자카 · 모토마치",
        pub:"고료카쿠코엔마에 → 전차 → 주지가이 하차 → 도보\n약 20분 · 200~260엔", taxi:"약 15분 · 1,500~2,000엔" },
      { d:"12/19(토)", r:"호텔 ↔ 로프웨이 · 베이 지역", pub:"도보 10분", taxi:"도보 10분 (택시 필요 없음)" },
      { d:"12/19(토)", r:"베이 지역 ↔ 다이몬요코초",
        pub:"도보 15~20분 또는 전차 (주지가이 ↔ 하코다테에키마에)", taxi:"약 5분 · 1,000엔 안팎" },
      { d:"12/20(일)", r:"호텔 → 유노카와 온천",
        pub:"주지가이 정류장 → 전차 2계통 → 유노카와온센 하차\n약 30분 · 200~260엔 · 짐 들고 타야 함", taxi:"약 20분 · 2,500~3,000엔" },
      { d:"12/20(일)", r:"유노카와 온천 → 하코다테 공항",
        pub:"노선버스 96계통 (하코다테 버스) · 10분 남짓 · 운임 저렴\n배차가 적어서 시간표 미리 확인 필요 (일요일엔 공항 셔틀 운행 안 함)", taxi:"약 10분 · 1,500~2,000엔" }
    ],
    total:{ pub:"1인 약 2,000~2,500엔", taxi:"1대 약 1만~1만 4천 엔 (둘이 나누면 1인 5,000~7,000엔)" },
    tip:{ pub:"토요일처럼 전차를 3번 넘게 타는 날은 전차 1일권이 이득일 수 있음", taxi:"택시 카드 결제 여부가 차마다 다르니 엔화 현금 조금 챙기기" }
  },

  /* 다른 플랜 (구글시트 '대중교통 플랜' · '택시 플랜' 탭) */
  plans: [
    { name:"🚋 대중교통 플랜", sub:"셔틀버스 + 노면전차 + 도보", days:[
      { title:"12/18(금) 셔틀버스로 시내 · 크리스마스 판타지", rows:[
        ["11:00","인천공항 T1 도착 · 수속 · 면세"],["12:00","공항에서 점심"],
        ["13:00","13:10 인천(ICN) 출발 (7C1513, 2시간 20분)"],["15:00","15:30 하코다테(HKD) 도착 · 입국"],
        ["16:00","공항 셔틀버스 → 호라이초 정류장 (약 30분, 700엔) · 호텔 체크인"],
        ["17:00","아카렌가 창고로 산책 (도보 10분) · 창고 상점 구경"],
        ["18:00","크리스마스 판타지: 18:00 점등 + 불꽃놀이 · 18:30 프리미엄 레드 트리 · 스프바 (700엔)"],
        ["19:00","저녁: 하코다테 시오라멘"],["20:00","베이 지역 야경 산책"],["21:00","숙소 복귀 · 휴식"]],
        alt:["셔틀 시간이 안 맞으면: 노선버스 96계통으로 하코다테역 (약 35분) → 전차로 주지가이. 짐 많으면 이 구간만 택시 (20~25분)",
             "눈이 많이 오면: 크리스마스 판타지는 짧게 보고 창고 안에서 쇼핑 · 저녁"] },
      { title:"12/19(토) 전차 1일권 · 저녁 유노카와 온천", rows:[
        ["08:00","주지가이 정류장 (도보 5분) → 전차 → 하코다테에키마에 (5분) · 전차 1일권 구입 추천"],
        ["09:00","하코다테 아침시장 · 덮밥 (연어 · 이쿠라 · 참치)"],
        ["10:00","하코다테에키마에 → 전차 → 고료카쿠코엔마에 → 도보 10분 · 고료카쿠 타워 전망대"],
        ["11:00","고료카쿠 공원 산책"],["12:00","점심: 럭키 피에로 (고료카쿠 근처 지점)"],
        ["13:00","고료카쿠코엔마에 → 전차 → 주지가이 · 하치만자카 언덕"],
        ["14:00","모토마치 교회들 산책 · 카페에서 쉬기"],
        ["15:00","15:30 하코다테산 로프웨이 탑승 (호텔에서 도보 10분)"],
        ["16:00","정상에서 일몰 → 야경 (핫팩 필수)"],
        ["17:00","하산 → 주지가이 → 전차 2계통 → 유노카와온센 (약 30분)"],
        ["18:00","유노카와 료칸 당일 입욕 (노천탕)"],["19:00","저녁: 유노카와 근처"],
        ["20:00","유노카와온센 → 전차 → 주지가이 (약 30분)"],["21:00","숙소 복귀 · 휴식"]],
        alt:["날씨 흐리면: 로프웨이를 금요일 17시로 당기고, 토요일 오후는 가네모리 창고 · 카페",
             "온천 대신: 다이몬요코초 (하코다테역 앞 포장마차 골목) 저녁 → 베이 지역 바",
             "고료카쿠를 줄이고 싶으면: 오전 아침시장 → 바로 모토마치로 와서 카페 · 산책을 길게"] },
      { title:"12/20(일) 오전 시내 · 버스로 공항", rows:[
        ["08:00","호텔 조식 또는 근처 카페"],["09:00","모토마치 · 베이 지역 아침 산책 (눈 온 다음 날 아침이 예쁨)"],
        ["10:00","짐 정리 · 체크아웃 (11:00까지)"],["11:00","주지가이 → 전차 → 하코다테에키마에 (짐 들고 이동)"],
        ["12:00","점심: 하코다테역 주변 · 하세가와 스토어 야키토리 벤또도 가능"],
        ["13:00","하코다테역 앞 → 노선버스 96계통 → 공항 (약 35분, 유노카와 경유) · 시간표 미리 확인"],
        ["14:00","공항 도착 · 수속"],["15:00","면세 · 쉬기"],
        ["16:00","16:30 하코다테(HKD) 출발 (7C1514, 3시간)"],["19:00","19:30 인천 T1 도착"]],
        alt:["버스 시간이 안 맞으면: 하코다테역에서 택시로 공항 (약 20분)",
             "오전에 아침시장 한 번 더 (전차로 하코다테에키마에, 짐은 역 코인락커)",
             "온천을 일요일에 하고 싶으면: 전차로 유노카와 → 온천 → 노선버스 96계통으로 공항 (10분 남짓, 배차 적음)"] }
    ]},
    { name:"🚕 택시 플랜", sub:"먼 구간은 택시, 가까운 곳은 도보", days:[
      { title:"12/18(금) 택시로 호텔 · 크리스마스 판타지", rows:[
        ["11:00","인천공항 T1 도착 · 수속 · 면세"],["12:00","공항에서 점심"],
        ["13:00","13:10 인천(ICN) 출발 (7C1513, 2시간 20분)"],["15:00","15:30 하코다테(HKD) 도착 · 입국"],
        ["16:00","택시로 호텔 (20~25분, 3,000~4,000엔) · 체크인"],
        ["17:00","아카렌가 창고로 산책 (도보 10분) · 창고 상점 구경"],
        ["18:00","크리스마스 판타지: 18:00 점등 + 불꽃놀이 · 18:30 프리미엄 레드 트리 · 스프바 (700엔)"],
        ["19:00","저녁: 하코다테 시오라멘"],["20:00","베이 지역 야경 산책"],["21:00","숙소 복귀 · 휴식"]],
        alt:["택시 줄이 길면: 공항 셔틀버스 → 호라이초 정류장 (약 30분, 700엔)",
             "눈이 많이 오면: 크리스마스 판타지는 짧게 보고 창고 안에서 쇼핑 · 저녁"] },
      { title:"12/19(토) 하코다테 종일 · 다이몬요코초", rows:[
        ["08:00","택시로 하코다테 아침시장 (약 5분, 1,000엔 안팎)"],
        ["09:00","하코다테 아침시장 · 덮밥 (연어 · 이쿠라 · 참치)"],
        ["10:00","택시로 고료카쿠 타워 (약 10분, 1,500엔 안팎) · 고료카쿠 타워 전망대"],
        ["11:00","고료카쿠 공원 산책"],["12:00","점심: 럭키 피에로 (고료카쿠 근처 지점)"],
        ["13:00","택시로 하치만자카 언덕 (약 15분, 1,500~2,000엔)"],
        ["14:00","모토마치 교회들 산책 · 카페에서 쉬기"],
        ["15:00","15:30 하코다테산 로프웨이 탑승 (호텔에서 도보 10분)"],
        ["16:00","정상에서 일몰 → 야경 (핫팩 필수)"],["17:00","하산 · 숙소에서 잠깐 휴식"],
        ["18:00","택시로 다이몬요코초 (약 5분) · 포장마차 골목에서 저녁"],["19:00","다이몬요코초에서 한 집 더"],
        ["20:00","택시로 베이 지역 → 바 또는 로컬 맥주집 · 오가며 트리 구경"],["21:00","숙소까지 도보 10분"]],
        alt:["날씨 흐리면: 로프웨이를 금요일 17시로 당기고, 토요일 오후는 가네모리 창고 · 카페",
             "온천을 토요일로 옮기려면: 로프웨이 후 택시로 유노카와 (약 20분) → 온천 · 저녁 → 택시로 복귀",
             "다이몬요코초 대신: 베이 지역 식당에서 저녁 → 숙소에서 일찍 쉬기"] },
      { title:"12/20(일) 수도원 · 온천 · 귀국", rows:[
        ["08:00","호텔 조식 또는 근처 카페"],["09:00","짐 정리 · 체크아웃"],
        ["10:00","택시로 트라피스틴 수도원 (약 30분) · 겨울 운영시간 미리 확인"],
        ["11:00","트라피스틴 수도원 · 눈 덮인 정원 산책 · 소프트아이스크림"],
        ["12:00","택시로 유노카와 온천 (10~15분) · 점심"],["13:00","료칸 당일 입욕 (노천탕)"],
        ["14:00","온천 · 휴식 · 머리 말리기"],["15:00","택시로 공항 (약 10분, 1,500~2,000엔) · 수속"],
        ["16:00","16:30 하코다테(HKD) 출발 (7C1514, 3시간)"],["19:00","19:30 인천 T1 도착"]],
        alt:["수도원이 쉬거나 눈이 너무 많이 오면: 수도원 빼고 모토마치 카페에서 느긋하게 → 유노카와",
             "귀국날 온천이 번거로우면: 온천 대신 유노카와 족욕 + 카페, 또는 호텔 근처 카페 후 택시로 바로 공항",
             "시간이 남으면: 공항 가기 전 유노카와 근처 카페 · 기념품 구경"] }
    ]}
  ],

  /* 맛집 · 명소 — 영업시간·평점은 이름을 눌러 구글맵에서 확인 */
  food: [
    at('asaichi',{ n:"하코다테 아침시장", g:"Hakodate Morning Market", c:"식사", m:"하코다테역 바로 옆 · 해산물 덮밥(연어·이쿠라·참치·성게) 가게 밀집 · 아침 일찍 갈수록 좋음" }),
    { n:"기쿠요 식당 본점", g:"Kikuyo Shokudo Honten Hakodate", c:"식사", lat:41.7731, lng:140.7249, m:"아침시장 안 · 원조 '도모에동'(성게·이쿠라·가리비) 덮밥으로 유명 · 대기 있음" },
    at('daimon',{ n:"다이몬요코초", g:"Daimon Yokocho", c:"식사", m:"하코다테역 앞 포장마차 골목 · 작은 가게 20여 곳 · 2차로 한 집 더 가기 좋음" }),
    { n:"아지사이 본점 (시오라멘)", g:"Hakodate Mentyubou Ajisai Honten", c:"식사", lat:41.7935, lng:140.7531, m:"하코다테 시오라멘 대표 가게 · 고료카쿠 타워 근처" },
    at('luckyG',{ n:"럭키 피에로 (고료카쿠 근처)", g:"Lucky Pierrot Goryokaku", c:"식사", m:"하코다테 로컬 버거 체인 · 차이니즈 치킨 버거가 대표 메뉴" }),
    { n:"럭키 피에로 베이에리어 본점", g:"Lucky Pierrot Bay Area Honten", c:"식사", lat:41.7669, lng:140.7167, m:"아카렌가 창고 근처 · 숙소에서 도보권" },
    { n:"하세가와 스토어 베이에리어점", g:"Hasegawa Store Bay Area", c:"간식", lat:41.7672, lng:140.7160, m:"하코다테 편의점 · 명물 '야키토리 벤또'(사실은 돼지고기 꼬치)" },
    { n:"하코다테 비어", g:"Hakodate Beer", c:"나이트라이프", lat:41.7701, lng:140.7222, m:"베이 지역 로컬 맥주집 · 하코다테 지역 맥주" },
    at('renga', { n:"가네모리 아카렌가 창고", g:"Kanemori Red Brick Warehouse", c:"쇼핑", m:"베이 지역 붉은 벽돌 창고 상점가 · 눈·비 피하기 좋음 · 크리스마스 판타지 회장 바로 앞" }),
    at('tree',  { n:"하코다테 크리스마스 판타지", g:"Hakodate Christmas Fantasy", c:"관광", m:"12월 한정 · 바다 위 대형 트리 · 18:00 점등 + 불꽃놀이 · 스프바 (700엔)" }),
    at('gtower',{ n:"고료카쿠 타워", g:"Goryokaku Tower", c:"관광", m:"전망대에서 눈 덮인 별 모양 성곽 조망" }),
    at('gpark', { n:"고료카쿠 공원", g:"Goryokaku Park", c:"관광", m:"별 모양 서양식 성곽 · 하코다테 부교소 복원 건물" }),
    at('gpark', { n:"고료카쿠 호시노유메 (별의 꿈)", g:"Goryokaku Park", c:"관광", m:"겨울 일루미네이션 · 해자를 따라 전구를 둘러 별 모양 성곽이 빛남 · 고료카쿠 타워 전망대에서 감상 · 점등 기간·시간 확인" }),
    at('hachi', { n:"하치만자카", g:"Hachimanzaka Slope", c:"관광", m:"항구까지 곧게 뻗은 언덕길 · 하코다테 대표 포토 스폿" }),
    at('church',{ n:"하코다테 하리스토스 정교회", g:"Hakodate Orthodox Church", c:"관광", m:"모토마치 교회 거리 · 근처에 가톨릭 모토마치 교회 · 성공회 교회" }),
    at('rope',  { n:"하코다테산 로프웨이", g:"Mount Hakodate Ropeway", c:"관광", m:"호텔에서 도보 10분 · 일몰 30분 전쯤 타면 일몰+야경 모두 감상 · 강풍 시 운휴" }),
    at('yuno',  { n:"유노카와 온천", g:"Yunokawa Onsen", c:"휴식", m:"공항에서 차로 10분 남짓 · 료칸 당일 입욕(노천탕) · 무료 족욕장" }),
    at('trap',  { n:"트라피스틴 수도원", g:"Trappistine Convent Hakodate", c:"관광", m:"정원 산책 · 소프트아이스크림 · 겨울 운영시간 미리 확인" })
  ],

  checklist: [
    { cat:"예약 · 티켓", items:[
      { id:"t1", text:"항공권 확인 (7C1513 12/18 13:10 · 7C1514 12/20 16:30)" },
      { id:"t2", text:"항공권 온라인 체크인", note:"인천·하코다테 각 구간" },
      { id:"t3", text:"Hotel enoe Hakodate 예약 확인", note:"호라이초 22-15 · 체크아웃 11:00" },
      { id:"t4", text:"여행자보험 가입 확인" },
      { id:"t5", text:"Visit Japan Web 입국 정보 등록 (QR 캡처)" },
      { id:"t6", text:"엔화 현금 준비", note:"택시는 카드 결제 여부가 차마다 다름" }
    ]},
    { cat:"날씨 · 현지정보 (출발 전)", items:[
      { id:"w1", text:"하코다테 날씨 · 적설 예보 확인", note:"토요일 흐리면 로프웨이를 금요일 17시로" },
      { id:"w2", text:"크리스마스 판타지 점등 · 불꽃놀이 시간 재확인" },
      { id:"w3", text:"공항 셔틀버스 시간표 확인", note:"일요일엔 공항 셔틀 운행 안 함" },
      { id:"w4", text:"노선버스 96계통 시간표 확인", note:"배차 적음" },
      { id:"w5", text:"유노카와 료칸 당일 입욕 시간 · 요금 확인" },
      { id:"w6", text:"트라피스틴 수도원 겨울 운영시간 확인 (택시 플랜)" }
    ]},
    { cat:"짐 챙기기 · 방한", items:[
      { id:"p1", text:"히트텍/기모 이너 상의·하의" },
      { id:"p2", text:"방수 패딩 · 아우터" },
      { id:"p3", text:"방한장갑, 넥워머, 비니" },
      { id:"p4", text:"핫팩 넉넉히", note:"로프웨이 야경 필수" },
      { id:"p5", text:"두꺼운 울 양말" }
    ]},
    { cat:"짐 챙기기 · 신발", items:[
      { id:"s1", text:"미끄럼 방지 신발 (방수)", note:"언덕길 · 빙판 주의" },
      { id:"s2", text:"휴대용 아이젠" }
    ]},
    { cat:"짐 챙기기 · 전자기기", items:[
      { id:"e1", text:"보조배터리", note:"추위에 배터리 빨리 닳음" },
      { id:"e2", text:"일본용 돼지코 어댑터 (11자형)" },
      { id:"e3", text:"카메라 + 여분 배터리" }
    ]},
    { cat:"짐 챙기기 · 서류/기타", items:[
      { id:"d1", text:"여권 (유효기간 확인)" },
      { id:"d2", text:"예약 바우처 캡처" },
      { id:"d3", text:"립밤, 핸드크림 (건조)" },
      { id:"d4", text:"상비약" },
      { id:"d5", text:"온천용 작은 수건 · 머리끈" }
    ]},
    { cat:"귀국 당일 (12/20)", items:[
      { id:"o1", text:"11:00 체크아웃" },
      { id:"o2", text:"16:30 출발 · 15:00쯤 공항 도착" },
      { id:"o3", text:"온천 후 머리 말리고 출발" }
    ]}
  ]
};
var DAYS = DATA.days, FOOD = DATA.food, CHECKLIST = DATA.checklist;

var CAT_COLOR  = {"이동":"#4E6E8A","카페":"#9A7635","빵집":"#A8703F","관광":"#2F7566","오로라":"#4B3F91",
                  "쇼핑":"#66727F","간식":"#C25D86","식사":"#D8632F","나이트라이프":"#8A4E32","휴식":"#5A8FA6"};
var FOOD_COLOR = {"카페":"#9A7635","빵집":"#A8703F","간식":"#C25D86","식사":"#D8632F",
                  "관광":"#2F7566","쇼핑":"#66727F","나이트라이프":"#8A4E32","휴식":"#5A8FA6"};
var CAT_ORDER  = ["카페","빵집","간식","식사","관광","쇼핑","나이트라이프","휴식"];

function $(id){ return document.getElementById(id); }
function esc(s){ return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
function gmaps(lat,lng){
  return "https://www.google.com/maps/dir/?api=1&destination="+lat+","+lng+"&travelmode=walking";
}
/* 항목(stop/food)에 실제 장소명이 있으면 그걸 쓴다 — 없으면 null */
function placeName(o){ return (o && o.g) ? o.g : null; }

/* 팝업·리스트에 표시할 이름 — 실제 장소명 우선, 없으면 계획 이름 */
function displayName(o){ return (o && o.g) ? o.g : String((o && (o.name || o.n)) || ""); }

/* 항목 → 구글맵 장소 페이지 (영업시간·리뷰·사진)
   1) gid(구글 Place ID)가 있으면 그 장소로 정확히 열기
   2) g(실제 장소명)가 있으면 그 이름으로 검색
   3) 둘 다 없으면 기존 방식대로 계획 이름에서 추출 */
function gplace(o){
  var lat = o.lat, lng = o.lng;
  var real = placeName(o);

  if (real && o.gid){
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(real) +
           "&query_place_id=" + encodeURIComponent(o.gid);
  }

  var raw = real || String(o.name || o.n || "");

  /* 출발·도착·체크인 같은 동작 행은 이름 검색이 무의미 → 좌표로 열기 */
  if (!real && /출발|도착|체크인|체크아웃|픽업|복귀|탑승|하차|짐|준비|휴식|보관|장보기|숙소|집에서|오로라 투어|투어 종료|이동/.test(raw)){
    return "https://www.google.com/maps/search/?api=1&query=" + lat + "," + lng;
  }

  var q = real ? real
              : raw.split("—").pop()
                   .replace(/\(.*?\)/g, "")
                   .replace(/[⭐⏰⚠️]/g, "").trim();
  if (lat > 64.10 && lat < 64.20 && lng > -22.10 && lng < -21.80){
    if (q.indexOf("Reykjav") === -1) q += " Reykjavík";
  } else if (lat > 60.10 && lat < 60.35 && lng > 24.80 && lng < 25.05){
    if (q.indexOf("Helsin") === -1) q += " Helsinki";
  }
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
}
function dayById(id){ return DAYS.filter(function(d){ return d.id===id; })[0]; }

/* ---------- 접속한 날짜에 맞는 Day 고르기 ---------- */
function localISO(dt){
  var y=dt.getFullYear(), m=dt.getMonth()+1, d=dt.getDate();
  return y + "-" + (m<10?"0":"") + m + "-" + (d<10?"0":"") + d;
}
var TODAY_ISO = localISO(new Date());

function initialDayId(){
  var q = /[?&]day=(\d+)/.exec(location.search);
  if (q){
    var n = parseInt(q[1],10);
    if (dayById(n)) return n;
  }
  var hit = DAYS.filter(function(d){ return d.iso === TODAY_ISO; })[0];
  if (hit) return hit.id;
  if (TODAY_ISO < DAYS[0].iso) return DAYS[0].id;
  if (TODAY_ISO > DAYS[DAYS.length-1].iso) return DAYS[DAYS.length-1].id;
  return DAYS[0].id;
}
function isToday(d){ return d.iso === TODAY_ISO; }

/* ---------- 번호 매기기 ---------- */
function stopLabels(day){
  var out=[], main=0, sub=0;
  day.stops.forEach(function(s){
    if (s.alt){
      sub++;
      out.push(String.fromCharCode(64+sub));   // A, B, C...
    } else {
      main++; sub=0;
      out.push(String(main));
    }
  });
  return out;
}

/* ---------- 연결 상태 ---------- */
function netUpdate(){
  var d = $('netdot');
  if (navigator.onLine){ d.classList.remove('off'); d.title="온라인"; }
  else { d.classList.add('off'); d.title="오프라인 — 저장된 내용으로 보는 중"; }
}
window.addEventListener('online', netUpdate);
window.addEventListener('offline', netUpdate);

/* ---------- 날짜 버튼 ---------- */
function buildDaybar(el, current, onPick){
  el.innerHTML = "";
  DAYS.forEach(function(d){
    var b = document.createElement('button');
    b.type = "button";
    b.className = "dbtn" + (d.id===current ? " on" : "");
    b.setAttribute('role','tab');
    b.setAttribute('aria-selected', d.id===current ? "true":"false");
    b.innerHTML = "Day " + d.id + (isToday(d) ? "<span class='todaydot'>오늘</span>" : "") +
                  "<span class='dd'>" + esc(d.date) + "</span>";
    if (isToday(d)) b.classList.add('today');
    b.addEventListener('click', function(){ onPick(d.id); });
    el.appendChild(b);
  });
}

/* ---------- 일정 행 HTML ---------- */
function stopHTML(s, i, day, label){
  var col = CAT_COLOR[s.cat] || day.color;
  return (s.move ? "<div class='conn'><span class='conn-ic'>➜</span>" + esc(s.move) + "</div>" : "") +
         "<div class='stop" + (s.alt ? " subrow" : "") + "' data-i='" + i + "'>" +
           (s.alt
             ? "<div class='no alt' style='color:" + col + ";border-color:" + col + "'>" + (label || "A") + "</div>"
             : "<div class='no' style='background:" + col + "'>" + (label || (i+1)) + "</div>") +
           "<div class='bd'>" +
             "<div class='tm'>" +
               (s.alt ? "<span class='altlabel sublabel'>대안</span> " : "") +
               esc(s.alt ? s.cat : s.t + " · " + s.cat) +
             "</div>" +
             "<div class='nm'>" + esc(s.name) + "</div>" +
             (placeName(s) ? "<div class='pl'>" + esc(s.g) + "</div>" : "") +
             (s.note ? "<div class='nt'>" + esc(s.note) + "</div>" : "") +
             "<a class='go' href='" + gmaps(s.lat,s.lng) + "' target='_blank' rel='noopener'>길찾기</a>" +
           "</div></div>";
}

/* ================= 일정 전체 탭 ================= */
var planDay = initialDayId();
function renderPlan(){
  buildDaybar($('daybar'), planDay, function(id){ planDay=id; renderPlan(); });
  var d = dayById(planDay);
  var h = "<div class='dayhead'><h2>Day " + d.id + " · " + esc(d.theme) + "</h2>" +
          "<div class='dt'>" + esc(d.date) + "</div>" +
          (d.weather ? "<div class='wx'>❄️ " + esc(d.weather) + "</div>" : "") +
          (d.memo ? "<div class='memo'>📝 " + esc(d.memo) + "</div>" : "") +
          "</div>";
  var LB = stopLabels(d);
  d.stops.forEach(function(s,i){ h += stopHTML(s,i,d,LB[i]); });
  $('planBody').innerHTML = h;
}

/* ================= 맛집 탭 (단일 선택 필터) ================= */
var selectedCat = 'all';   /* 'all' 이면 전체 표시, 아니면 그 카테고리만 */

function renderChips(){
  var el = $('chips'); el.innerHTML = "";

  var allBtn = document.createElement('button');
  allBtn.type = "button";
  allBtn.className = "chip" + (selectedCat==='all' ? " on" : "");
  if (selectedCat==='all') allBtn.style.background = "#1D5E96";
  allBtn.textContent = "전체 " + FOOD.length;
  allBtn.addEventListener('click', function(){
    selectedCat = 'all';
    renderChips(); renderFoodList();
    if (foodOn) drawFood();
  });
  el.appendChild(allBtn);

  CAT_ORDER.forEach(function(cat){
    var n = FOOD.filter(function(f){ return f.c===cat; }).length;
    if(!n) return;
    var b = document.createElement('button');
    b.type="button";
    var on = selectedCat === cat;
    b.className = "chip" + (on ? " on" : "");
    if(on) b.style.background = FOOD_COLOR[cat];
    b.textContent = cat + " " + n;
    b.addEventListener('click', function(){
      /* 같은 걸 다시 누르면 전체로 복귀, 아니면 그 카테고리만 단독 표시 */
      selectedCat = (selectedCat === cat) ? 'all' : cat;
      renderChips();
      renderFoodList();
      if (foodOn) drawFood();
    });
    el.appendChild(b);
  });
}

function renderFoodList(){
  var list = selectedCat === 'all' ? FOOD : FOOD.filter(function(f){ return f.c === selectedCat; });
  if(!list.length){ $('foodBody').innerHTML = "<div class='empty'>해당 분류가 없어요.</div>"; return; }
  var h = "";
  list.forEach(function(f){
    var col = FOOD_COLOR[f.c] || "#666";
    h += "<div class='fcard'><div class='r1'>" +
           "<span class='cat' style='background:" + col + "'>" + esc(f.c) + "</span>" +
           "<a class='nm nmlink' href='" + gplace(f) + "' target='_blank' rel='noopener'>" + esc(displayName(f)) + "</a>" +
           (f.r ? "<span class='rt'>★ " + f.r + "</span>" : "") +
         "</div>" +
         (f.h ? "<div class='hr'>🕘 " + esc(f.h) + "</div>" : "") +
         (f.m ? "<div class='mm'>" + esc(f.m) + "</div>" : "") +
         "<a class='go' href='" + gmaps(f.lat,f.lng) + "' target='_blank' rel='noopener'>길찾기</a>" +
         "</div>";
  });
  $('foodBody').innerHTML = h;
}

/* ================= 체크리스트 탭 ================= */
/* ================= 교통 탭 ================= */
function nl(s){ return esc(s).replace(/\n/g,"<br>"); }
function renderTransit(){
  var T = DATA.transit, h = "<div class='mvnote'>" + esc(T.note) + "</div>";
  T.routes.forEach(function(r){
    h += "<div class='mvcard'>" +
           "<div class='mvhd'><span class='mvd'>" + esc(r.d) + "</span>" + esc(r.r) + "</div>" +
           "<div class='mvrow'><span class='mvic pub'>🚋 대중교통</span><div>" + nl(r.pub) + "</div></div>" +
           "<div class='mvrow'><span class='mvic taxi'>🚕 택시</span><div>" + nl(r.taxi) + "</div></div>" +
         "</div>";
  });
  h += "<div class='mvcard mvsum'>" +
         "<div class='mvhd'>합계 (대략)</div>" +
         "<div class='mvrow'><span class='mvic pub'>🚋 대중교통</span><div>" + esc(T.total.pub) + "<div class='mvtip'>💡 " + esc(T.tip.pub) + "</div></div></div>" +
         "<div class='mvrow'><span class='mvic taxi'>🚕 택시</span><div>" + esc(T.total.taxi) + "<div class='mvtip'>💡 " + esc(T.tip.taxi) + "</div></div></div>" +
       "</div>";
  h += "<h3 class='mvsec'>다른 플랜으로 다니려면</h3>";
  DATA.plans.forEach(function(pl){
    h += "<div class='plhd'>" + esc(pl.name) + "<span>" + esc(pl.sub) + "</span></div>";
    pl.days.forEach(function(d){
      h += "<details class='pl'><summary>" + esc(d.title) + "</summary><div class='plbd'>";
      d.rows.forEach(function(r){
        h += "<div class='plr'><span class='plt'>" + esc(r[0]) + "</span><span>" + esc(r[1]) + "</span></div>";
      });
      if (d.alt && d.alt.length){
        h += "<div class='plalt'>";
        d.alt.forEach(function(a, k){ h += "<div>대안 " + "①②③④"[k] + " " + esc(a) + "</div>"; });
        h += "</div>";
      }
      h += "</div></details>";
    });
  });
  $('moveBody').innerHTML = h;
}

var CHECK_KEY = 'hkd26_checklist_v1';
function loadCheckState(){
  try { return JSON.parse(localStorage.getItem(CHECK_KEY) || "{}"); }
  catch(e){ return {}; }
}
function saveCheckState(st){
  try { localStorage.setItem(CHECK_KEY, JSON.stringify(st)); } catch(e){}
}
var checkState = loadCheckState();

function checklistCounts(){
  var total=0, done=0;
  CHECKLIST.forEach(function(g){
    g.items.forEach(function(it){
      total++;
      if (checkState[it.id]) done++;
    });
  });
  return {total:total, done:done};
}

function renderChecklist(){
  var h = "";
  CHECKLIST.forEach(function(g){
    h += "<div class='ckcat'>" + esc(g.cat) + "</div>";
    g.items.forEach(function(it){
      var on = !!checkState[it.id];
      h += "<div class='ckitem" + (on?" on":"") + "' data-id='" + it.id + "'>" +
             "<div class='ckbox" + (on?" on":"") + "'>" + (on?"✓":"") + "</div>" +
             "<div class='ckbd'>" +
               "<div class='cktext'>" + esc(it.text) + "</div>" +
               (it.note ? "<div class='cknote'>" + esc(it.note) + "</div>" : "") +
             "</div>" +
           "</div>";
    });
  });
  $('checkBody').innerHTML = h;
  Array.prototype.forEach.call($('checkBody').querySelectorAll('.ckitem'), function(row){
    row.addEventListener('click', function(){
      var id = row.dataset.id;
      checkState[id] = !checkState[id];
      saveCheckState(checkState);
      renderChecklist();
      updateCheckProg();
    });
  });
}

function updateCheckProg(){
  var c = checklistCounts();
  $('checkProg').textContent = c.done + " / " + c.total + " 완료";
}

$('btnCheckReset').addEventListener('click', function(){
  if (!confirm("체크리스트를 전체 초기화할까요?")) return;
  checkState = {};
  saveCheckState(checkState);
  renderChecklist();
  updateCheckProg();
});

/* ================= 지도 + 시트 ================= */
var map=null, tiles=null, dayLayer=null, foodLayer=null, meMarker=null, canvasRenderer=null;
var mapDay=initialDayId(), foodOn=false, mapReady=false, dayMarkers=[], selected=-1;
var TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

function sheetPeekPx(){
  var v = getComputedStyle(document.documentElement).getPropertyValue('--peek');
  return parseInt(v,10) || 238;
}

function initMap(){
  if (mapReady){ setTimeout(function(){ map.invalidateSize(); }, 60); return; }

  map = L.map('map', { zoomControl:false, preferCanvas:true, tap:true })
         .setView([41.7700,140.7300], 13);   /* 기본: 하코다테 시내 */
  tiles = L.tileLayer(TILE_URL, {
    maxZoom:18, minZoom:4, crossOrigin:true, attribution:'&copy; OpenStreetMap'
  }).addTo(map);

  canvasRenderer = L.canvas({ padding:0.4 });
  dayLayer  = L.layerGroup().addTo(map);
  foodLayer = L.layerGroup();

  rebuildMapDaybar();
  mapReady = true;
  drawDay(true);
  setTimeout(function(){ map.invalidateSize(); }, 80);
}

function rebuildMapDaybar(){
  buildDaybar($('mapDaybar'), mapDay, function(id){
    mapDay = id; selected = -1;
    rebuildMapDaybar(); drawDay(true);
  });
}

function drawDay(fit){
  if(!mapReady) return;
  dayLayer.clearLayers();
  dayMarkers = [];
  var d = dayById(mapDay);
  var LB = stopLabels(d);

  var mainPts = d.stops.filter(function(s){ return !s.alt; })
                       .map(function(s){ return [s.lat,s.lng]; });
  if (mainPts.length > 1){
    L.polyline(mainPts, {color:d.color, weight:4, opacity:.85, dashArray:"1,9", lineCap:"round"})
     .addTo(dayLayer);
  }

  d.stops.forEach(function(s,i){
    var col = CAT_COLOR[s.cat] || d.color;
    var pinHTML = s.alt
      ? "<div class='num-pin alt' style='color:"+col+";border-color:"+col+"'><span>"+LB[i]+"</span></div>"
      : "<div class='num-pin' style='background:"+d.color+"'><span>"+LB[i]+"</span></div>";

    var m = L.marker([s.lat,s.lng], {
      icon: L.divIcon({ className:"", html:pinHTML,
        iconSize:[30,30], iconAnchor:[15,28], popupAnchor:[0,-26] })
    }).bindPopup(
      "<div class='pp-c' style='color:"+col+"'>"+(s.alt ? "대안 · " : esc(s.t)+" · ")+esc(s.cat)+"</div>"+
      "<div class='pp-n'><a class='nmlink' href='"+gplace(s)+"' target='_blank' rel='noopener'>"+LB[i]+". "+esc(displayName(s))+"</a></div>"+
      (placeName(s) ? "<div class='pp-p'>"+esc(s.name)+"</div>" : "")+
      (s.note ? "<div class='pp-t'>"+esc(s.note)+"</div>" : "")+
      "<a class='pp-l' href='"+gmaps(s.lat,s.lng)+"' target='_blank' rel='noopener'>📍 길찾기</a>"
    ).addTo(dayLayer);
    m.on('click', function(){ selectStop(i, false); });
    dayMarkers.push(m);
  });

  renderSheetList(d);
  if (fit) fitDay();
}

function fitDay(){
  var d = dayById(mapDay);
  var pts = d.stops.filter(function(s){ return !s.alt; })
                   .map(function(s){ return [s.lat,s.lng]; });
  if (!pts.length) pts = d.stops.map(function(s){ return [s.lat,s.lng]; });
  var pad = $('sheet').classList.contains('open')
            ? Math.round(window.innerHeight * 0.72)
            : sheetPeekPx();
  if (pts.length === 1){
    map.setView(pts[0], 12);
    return;
  }
  map.fitBounds(L.latLngBounds(pts), {
    paddingTopLeft:[24, 62],
    paddingBottomRight:[24, pad + 16]
  });
}

function renderSheetList(d){
  var h = "";
  var LB = stopLabels(d);
  d.stops.forEach(function(s,i){ h += stopHTML(s,i,d,LB[i]); });
  var el = $('stopList');
  el.innerHTML = h;
  Array.prototype.forEach.call(el.querySelectorAll('.stop'), function(row){
    row.addEventListener('click', function(e){
      if (e.target && e.target.classList.contains('go')) return;
      selectStop(parseInt(row.dataset.i,10), true);
    });
  });
}

function selectStop(i, fromList){
  selected = i;
  var d = dayById(mapDay), s = d.stops[i];

  Array.prototype.forEach.call($('stopList').querySelectorAll('.stop'), function(r){
    r.classList.toggle('sel', parseInt(r.dataset.i,10) === i);
  });

  if (fromList){
    var off = $('sheet').classList.contains('open') ? 0 : 0.28;
    map.setView([s.lat + off * 0.004, s.lng], Math.max(map.getZoom(), 13), {animate:true});
    if (dayMarkers[i]) dayMarkers[i].openPopup();
  } else {
    var row = $('stopList').querySelector(".stop[data-i='"+i+"']");
    if (row) row.scrollIntoView({block:'nearest', behavior:'smooth'});
  }
}

function drawFood(){
  foodLayer.clearLayers();
  FOOD.forEach(function(f){
    if (selectedCat !== 'all' && f.c !== selectedCat) return;
    var col = FOOD_COLOR[f.c] || "#666";
    L.circleMarker([f.lat,f.lng], {
      renderer:canvasRenderer, radius:7, weight:2,
      color:"#fff", fillColor:col, fillOpacity:1
    }).bindPopup(
      "<div class='pp-c' style='color:"+col+"'>"+esc(f.c)+(f.r?" · ★"+f.r:"")+"</div>"+
      "<div class='pp-n'><a class='nmlink' href='"+gplace(f)+"' target='_blank' rel='noopener'>"+esc(displayName(f))+"</a></div>"+
      (placeName(f) ? "<div class='pp-p'>"+esc(f.n)+"</div>" : "")+
      (f.h ? "<div class='pp-t'>🕘 "+esc(f.h)+"</div>" : "")+
      (f.m ? "<div class='pp-t'>"+esc(f.m)+"</div>" : "")+
      "<a class='pp-l' href='"+gmaps(f.lat,f.lng)+"' target='_blank' rel='noopener'>📍 길찾기</a>"
    ).addTo(foodLayer);
  });
}

/* ---------- 시트 열고 닫기 ---------- */
var sheet, grip;
function setSheet(open){
  sheet.classList.toggle('open', open);
  grip.setAttribute('aria-expanded', open ? "true" : "false");
  $('gripText').textContent = open ? "아래로 내리면 지도 넓게" : "위로 올리면 전체 일정";
  $('view-map').classList.toggle('sheetopen', open);
  setTimeout(function(){ if(map) map.invalidateSize(); }, 240);
}

function initSheet(){
  sheet = $('sheet'); grip = $('grip');
  grip.addEventListener('click', function(){
    setSheet(!sheet.classList.contains('open'));
  });

  var y0 = null;
  function start(e){ y0 = (e.touches ? e.touches[0].clientY : e.clientY); }
  function end(e){
    if (y0 === null) return;
    var y1 = (e.changedTouches ? e.changedTouches[0].clientY : e.clientY);
    var dy = y1 - y0;
    y0 = null;
    if (Math.abs(dy) < 24) return;
    setSheet(dy < 0);
  }
  grip.addEventListener('touchstart', start, {passive:true});
  grip.addEventListener('touchend', end, {passive:true});
  grip.addEventListener('mousedown', start);
  grip.addEventListener('mouseup', end);
}

/* ---------- 지도 타일 미리 저장 (구역별 줌 다르게: 시내는 세밀, 남부해안 장거리 구간은 낮은 줌) ---------- */
function lon2x(lon,z){ return Math.floor((lon+180)/360*Math.pow(2,z)); }
function lat2y(lat,z){
  var r = lat*Math.PI/180;
  return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*Math.pow(2,z));
}
function tileListForBounds(b, zooms){
  var out=[];
  zooms.forEach(function(z){
    var x1=lon2x(b[1],z), x2=lon2x(b[3],z), y1=lat2y(b[2],z), y2=lat2y(b[0],z);
    for(var x=Math.min(x1,x2); x<=Math.max(x1,x2); x++)
      for(var y=Math.min(y1,y2); y<=Math.max(y1,y2); y++)
        out.push(TILE_URL.replace("{z}",z).replace("{x}",x).replace("{y}",y));
  });
  return out;
}
/* b = [북쪽위도, 서쪽경도, 남쪽위도, 동쪽경도] */
var SAVE_AREAS = [
  { name:"하코다테 시내 (모토마치·베이·역·고료카쿠)", b:[41.8000,140.7000, 41.7560,140.7600], z:[13,14,15,16] },
  { name:"유노카와 온천·공항·수도원",                b:[41.8000,140.7600, 41.7650,140.8350], z:[12,13,14,15] }
];
var SAVE_CAP=1600;
function uniq(a){ var s={}; return a.filter(function(v){ if(s[v]) return false; s[v]=1; return true; }); }

function prefetchTiles(){
  var btn=$('btnSave'), note=$('saveNote'), bar=$('saveBar'), fill=$('saveFill');
  if(!navigator.onLine){ note.textContent = "인터넷에 연결된 상태에서 눌러주세요."; return; }

  var urls=[];
  SAVE_AREAS.forEach(function(a){ urls = urls.concat(tileListForBounds(a.b, a.z)); });
  urls = uniq(urls).slice(0, SAVE_CAP);

  btn.disabled = true; bar.hidden = false;
  var done=0, fail=0, i=0, CONC=4;
  function step(){
    if(i >= urls.length) return Promise.resolve();
    var url = urls[i++];
    return fetch(url, {mode:'cors', cache:'force-cache'})
      .catch(function(){ fail++; })
      .then(function(){
        done++;
        fill.style.width = Math.round(done/urls.length*100) + "%";
        note.textContent = "저장 중… " + done + " / " + urls.length;
        return new Promise(function(r){ setTimeout(r,30); }).then(step);
      });
  }
  var ws=[]; for(var w=0; w<CONC; w++) ws.push(step());
  Promise.all(ws).then(function(){
    btn.disabled = false;
    note.textContent = fail > urls.length/3
      ? "일부만 저장됐어요. 신호가 좋은 곳에서 한 번 더 눌러주세요."
      : "저장 완료. 하코다테 시내·유노카와·공항 지도가 오프라인에서도 보여요.";
    setTimeout(function(){ bar.hidden = true; fill.style.width = "0"; }, 2500);
  });
}

/* ================= 화면 전환 ================= */
var VIEWS = { map:'view-map', plan:'view-plan', food:'view-food', move:'view-move', check:'view-check' };
function show(v){
  Object.keys(VIEWS).forEach(function(k){ $(VIEWS[k]).hidden = (k !== v); });
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function(t){
    var on = t.dataset.v === v;
    t.classList.toggle('on', on);
    t.setAttribute('aria-selected', on ? "true" : "false");
  });
  if (v === 'map') initMap();
}
Array.prototype.forEach.call(document.querySelectorAll('.tab'), function(t){
  t.addEventListener('click', function(){ show(t.dataset.v); });
});

$('btnFit').addEventListener('click', function(){ fitDay(); });

$('btnFood').addEventListener('click', function(){
  foodOn = !foodOn;
  this.setAttribute('aria-pressed', foodOn ? "true":"false");
  if (foodOn){ foodLayer.addTo(map); drawFood(); } else { map.removeLayer(foodLayer); }
});

$('btnLoc').addEventListener('click', function(){
  if(!navigator.geolocation){ alert("이 기기에서는 위치를 쓸 수 없어요."); return; }
  var b = this; b.textContent = "…";
  navigator.geolocation.getCurrentPosition(function(p){
    b.textContent = "📍";
    if(meMarker) map.removeLayer(meMarker);
    meMarker = L.marker([p.coords.latitude,p.coords.longitude], {
      icon: L.divIcon({className:"", html:"<div class='me-dot'></div>",
                       iconSize:[18,18], iconAnchor:[9,9]})
    }).addTo(map);
    map.setView([p.coords.latitude,p.coords.longitude], 15);
  }, function(){
    b.textContent = "📍";
    alert("위치를 가져오지 못했어요. 설정에서 위치 권한과 GPS를 확인해주세요.");
  }, {enableHighAccuracy:true, timeout:10000, maximumAge:60000});
});

$('btnSave').addEventListener('click', prefetchTiles);

/* 최신 내용으로 새로고침 — 앱 파일 캐시를 비우고 다시 받아옴 */
$('btnReload').addEventListener('click', function(){
  var b = this;
  b.classList.add('spin');
  if (!navigator.onLine){
    b.classList.remove('spin');
    alert("인터넷에 연결된 상태에서 눌러주세요.");
    return;
  }
  var jobs = [];
  if (window.caches){
    jobs.push(caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){
        /* 지도 타일 캐시는 그대로 두고 앱 파일 캐시만 삭제 */
        if (k.indexOf('tiles') === -1) return caches.delete(k);
      }));
    }));
  }
  if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations){
    jobs.push(navigator.serviceWorker.getRegistrations().then(function(rs){
      return Promise.all(rs.map(function(r){ return r.update(); }));
    }));
  }
  Promise.all(jobs).catch(function(){}).then(function(){
    location.reload(true);
  });
});

window.addEventListener('resize', function(){
  if (map) setTimeout(function(){ map.invalidateSize(); }, 120);
});

/* ================= 시작 ================= */
netUpdate();
initSheet();
renderPlan();
renderChips();
renderFoodList();
renderTransit();
renderChecklist();
updateCheckProg();
show('map');

})();
