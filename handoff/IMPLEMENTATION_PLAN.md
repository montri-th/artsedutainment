# CityMETER Arts and Edutainment — Implementation Plan (0.1.0)

ฉบับเครื่องอ่าน: `implementation-plan.json` (schema 1.5.0) · ฐานโค้ด: CityMETER · Tourist Destination 0.3.5 (`montri-th/touristdestination` @ `9c922c8`) บน citymeter-shell 0.7.8

## สถาปัตยกรรม

Static site ไม่มี build step: `index.html` + import map (cache tag เดียว) → `js/app.js` · ข้อมูล `data/arts-edutainment.json` (แถวแบบคอลัมน์ + พจนานุกรม + meta) และ `data/build-report.json` · ขอบเขต `data/area-index.json`, `data/frames/`, `data/provinces.geojson` · บริบทของพื้นที่อ่านจาก `../administrativearea/data/trend/` · MapLibre GL 5.6.2 (unpkg) · OpenFreeMap · อาคารจาก OpenStreetMap

| โมดูล | หน้าที่ |
|---|---|
| `js/model.js` | ถอดข้อมูล การอ่านสามแบบ (`METRICS`) สถานะ ความสัมพันธ์ระหว่างรายการ `additiveRows` ตัวกรอง ยอด ลิงก์ |
| `js/area-insight.js` | ข้อค้นพบแรกต่อการอ่าน |
| `js/areas.js` | ดัชนีพื้นที่ · ยอดของเขต/อำเภอไม่นับรายการที่ผูกกับรายการอื่น |
| `js/profile-model.js` · `js/panel.js` | โมเดลและหน้าตาของแผง: สองตัวเลขของทะเบียน สถานะ เหตุ รายการที่ผูกกัน ชนิดของจุด “รอบ ๆ 1 กม.” |
| `js/charts.js` · `js/chart-model.js` | กราฟสามมุมมอง |
| `js/map-layers.js` · `js/provinces.js` · `js/pins.js` · `js/labels.js` · `js/stations.js` | แผนที่ สัญลักษณ์ทึบและโปร่ง |
| `js/trend-view.js` · `js/context.js` | บริบทของพื้นที่ (คนในทะเบียน) |
| `js/scales.js` · `js/cues.js` | สี LDS `count` และ series ของประเภท |
| `js/lang.js` · `js/lang-en.js` | ภาษาอังกฤษ |
| `js/shell/` | citymeter-shell 0.7.8 (ไบต์เดียวกันทุกเดโม) |
| `scripts/build-data.py` + `scripts/dataset.json` | สร้างข้อมูลจาก export ของชีต ตามค่าที่เขียนไว้ชัดในไฟล์ตั้งค่า |
| `scripts/check-withheld.py` | ตรวจด้วยโค้ดอีกชุดว่าไม่มีอะไรของแถวที่ไม่เผยแพร่อยู่ในไฟล์ใด |

## งาน

T01–T11 เสร็จในรุ่นนี้ · T12 (เมนูชุดข้อมูลของทุกเดโมแสดงเดโมนี้ ต้องออกชุดกลางรุ่นใหม่) และ T13 (เผยแพร่และตรวจเว็บจริง) ยังเปิดอยู่ รอเจ้าของอนุมัติ

## Acceptance criteria

A1–A16 ใน `implementation-plan.json` ผลตรวจอยู่ใน `VERIFICATION.md` · A16 (เว็บจริง) ยังไม่ได้ตรวจ

## Backlog

B1 เมนูชุดข้อมูลแสดงเดโมนี้ · B2 คำตอบของเจ้าของเรื่องตำแหน่งที่ยังไม่ยืนยัน 862 จุด และ 1,595 แถวที่ไม่เผยแพร่ · B3 จุดอ้างอิงของ 34 รายการที่ผ่านกติกานับแต่ยังไม่มีจุด · B4 จับคู่รายการที่อาจซ้ำซึ่งทะเบียนยังไม่ได้จับคู่ · B5 รหัสชุดข้อมูลของ production เมื่อทะเบียนกลางประกาศ · B6 ชื่ออังกฤษของรายการเมื่อชีตมี
