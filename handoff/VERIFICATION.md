# CityMETER Arts and Edutainment — verification

**Release 0.1.15 (2027-01-01, cache tag `20270101-r5`):** citymeter-shell 0.16.0. The menu lists Condo for Sale, Condo for Rent and House for Sale, a link to a condominium or an estate of theirs opens it, and the list of what opens, grows or closes near a place names the place itself “here”. Where the basemap maps no building, the grey CityMETER building under the coloured one of the open place is no longer drawn: it flickered through it. Otherwise this page looks and works as before. This demo's own tests pass.

**Release 0.1.14 (2027-01-01, cache tag `20270101-r4`):** The round of January checks the register against its own rule (a page or a map entry that names the place and its point): 100 → 506 of 1,307 records count, 801 still wait. citymeter-shell 0.15.0. A map that cannot start says why in plain words, a part of the page whose files a site does not hold leaves itself out, the market section says where a register does not reach, and a new block in it lists what opens, grows or closes near the place, each row with its year and the page it was read from. This demo's own tests pass.

**Release 0.1.13 (2027-01-01, cache tag `20270101-r1`):** citymeter-shell 0.14.0. Where the page is published its register arrives in parts: the whole country at once, with every point to about a kilometre, and the exact point and the sources of a place when a reader looks at its province. A place opens on its exact point as before, and every count, name and link is the same. The line under the answer that says use is counted also names the page of terms of use of the data. This demo's own tests pass.

**Release 0.1.12 (2026-12-31, cache tag `20261231-r7`):** citymeter-shell 0.13.0. The page shows the 6 neighbourhoods where 26 of its places gather. This demo's own tests pass.

**Release 0.1.11 (2026-12-31, cache tag `20261231-r5`):** citymeter-shell 0.12.0: how much the page is used is counted in totals, without knowing who; a line under the answer says what is counted and turns it off. No data file changes. This demo's own tests pass.

**Release 0.1.10 (2026-12-31, cache tag `20261231-r1`):** citymeter-shell 0.11.0: a name typed opens what it means, every view has a short link to send, a place whose position is not confirmed is tied to the building its point stands in too, and still says that the position is not confirmed, a place can be kept and set beside another, and the market section says its findings as cards with the people who live round a point. No data file changes. This demo's own tests pass.

**Release 0.1.9 (2026-12-26, cache tag `20261226-r1`):** citymeter-shell 0.10.1: the dataset picker lists Non-bank, in Location. No data file changes. This demo's own tests pass.

**Release 0.1.3 (2026-12-25, cache tag `20261225-r4`):** citymeter-shell 0.8.0 (23 files in `js/shell/`, `subareas.css` and the shared test; the page does not use the new parts yet). `npm test`: 245 pass, 0 fail. The data files and the page are those of release 0.1.2; everything below was recorded for that release unless it says otherwise.

**Release 0.1.2 (2026-12-25, cache tag `20261225-r3`):** the register’s later round is in: 100 listings pass its count rule (88 before), 1,207 wait, every listing keeps the day it was last checked. Rebuilt from the export of 2026-12-25 (SHA-256 `e8943754a615dbff57c488ce18a97c59ff8854d2d90bdf3f1c54dab9a294c02e`): `data/arts-edutainment.json` 482,519 bytes, SHA-256 `b91144136d3a2acd517a4d278abab6ae033ae5a98eca6915e51fe73054c3d923`. The count view and the decisions of the register were compared with its rows cell by cell before the build; `scripts/check-withheld.py` passes; `npm test`: 225 pass, 0 fail, 1 skipped. The other listings, their names, points and links are those of 0.1.0. Not verified before publication: the live page.

**Release 0.1.1 (2026-12-25, cache tag `20261225-r2`):** citymeter-shell 0.7.8 (25 files; the picker lists 47 demos) and a mall's whole campus in 3D for the listing in it. `npm test`: 225 pass, 0 fail. The data files are those of release 0.1.0; everything below was recorded for that release unless it says otherwise.

รุ่น 0.1.0 · ตรวจในเครื่อง 25 ธันวาคม 2569 เวลา 01:48–01:56 น. · ยังไม่เผยแพร่ จึงยังไม่มีผลตรวจเว็บจริง (§5 ว่าง)

ไฟล์ข้อมูลที่ตรวจ: `data/arts-edutainment.json` 480,096 bytes · SHA-256 `8535cc13fb156d2ccbcaa30d2fd0b019babf5793a8cf349e6b6a2e7190c95518` · สร้างจาก export ของทะเบียนวิจัยที่อ่าน 24 ธันวาคม 2569 (SHA-256 `85db4dfd3ada8e801088627adc2f2141bfa02992818c4b0ea02ce95487f1a47b`)

## 1. Tests และตัวตรวจ

| ตรวจอะไร | ผล |
|---|---|
| `CITYMETER_ARTS_MASTER=<export> npm test` | 219 tests · ผ่าน 219 · ไม่ผ่าน 0 |
| `npm test` (ไม่มี export) | 219 tests · ผ่าน 218 · ข้าม 1 (การตรวจลึกที่ต้องใช้ export) |
| ตัวตรวจเดโมใหม่ของครอบครัว | ผ่าน 10 จาก 10 ข้อ: files · shell (24 ไฟล์ของ 0.7.7) · discovery · languages · versions · identity · trend · trend-files · hygiene · budget (173 จาก 250 ไฟล์) |
| `npm run check:lds` เทียบไฟล์ LDS 0.9.7 และ Location Intelligence Profile | 124 ตรง · 0 ไม่ตรง |
| `scripts/check-withheld.py` (อ่าน export ใหม่ด้วยโค้ดอีกชุด) | รหัส 0 · ลิงก์ 0 · ชื่อ 0 ของแถวที่ไม่เผยแพร่ อยู่ในไฟล์ข้อความ 199 ไฟล์ |
| เทียบกับแท็บของทะเบียนโดยตรง (สคริปต์แยก ไม่อยู่ใน repository) | รายการที่ผ่านกติกานับ = รหัสในมุมมองนับของทะเบียนทุกตัว (88) · รายการรอตรวจ = แถวที่ทะเบียนพักไว้ ลบแถวที่ไม่เผยแพร่ (1,219) · จุดที่ทะเบียนเลือกแล้วตรงกับทะเบียนทุกจุด (47) |

## 2. หน้าจอที่ render และเปิดดูภาพ

เซิร์ฟเวอร์ในเครื่อง · Chrome แบบ headless · MapLibre 5.6.2 จากสำเนาในเครื่อง · ไฟล์บริบทของพื้นที่จาก CityMETER Administrative Area วางข้างหน้านี้ · โฮสต์อื่นทั้งหมดถูกปิด

| ภาพ | พร้อมใช้ | ข้อผิดพลาดของแอป | คำขอในเครื่องที่ล้ม | คำแปลที่ขาด | ข้อความล้นหรือถูกตัด |
|---|---:|---:|---:|---:|---:|
| ไทย · 1440×900 · สว่าง | 1,314 ms | 0 | 0 | 0 | 0 |
| อังกฤษ · 1440×900 · มืด | 1,154 ms | 0 | 0 | 0 | 0 |
| ไทย · 393×740 · สว่าง | 1,410 ms | 0 | 0 | 0 | 0 |
| อังกฤษ · 393×740 · มืด | 733 ms | 0 | 0 | 0 | 0 |

- render เพิ่มอีก 19 ภาพ (การอ่านสามแบบ · จังหวัด · เขต · รายการทั้งสามชนิดของจุด · ตาราง · แผ่นข้อมูลบนมือถือ · ทั้งประเทศ · สองรายการที่ไม่แสดงลิงก์) ไม่มีข้อผิดพลาดของแอป คำขอในเครื่องที่ล้ม หรือข้อความที่ถูกตัด
- **ป้ายของพื้นที่ที่ไม่มีรายการ:** ค้นคำที่เหลือ 1 รายการ แล้วดูทั้งประเทศ (เดสก์ท็อปและมือถือ) มีป้ายเดียวคือจังหวัดของรายการนั้น · เลือกจังหวัดหรือเขตที่ไม่มีรายการ ป้ายของพื้นที่ที่เลือกแสดง “–” · ไม่มีป้ายที่เป็นศูนย์ในทั้ง 23 ภาพ
- ภาษาอังกฤษ 42 มุมมองบนเดสก์ท็อปและ 6 มุมมองบนมือถือ: `window.__citymeterI18n.missing` ว่างทุกมุมมอง · ข้อความไทยที่เหลือคือชื่อรายการตามที่แหล่งเขียน และคำที่ผู้ใช้พิมพ์ค้นเอง
- บางภาพมีข้อความ “Failed to load resource” หนึ่งครั้งในคอนโซล เพราะโฮสต์ของข้อมูลความสูงของพื้นดินถูกปิดไว้ในการ render ไม่ใช่ข้อผิดพลาดของหน้า

## 3. สิ่งที่พบจากการดูภาพ และแก้แล้ว

- ชื่อรายการบังป้ายเขตที่โฟกัสสองเขตในภาพแรก: ชื่อจัดที่ใหม่ทุกครั้งที่ป้ายเขตสร้างใหม่ · ป้ายเขตชื่อยาวในภาษาอังกฤษหาที่ว่างได้
- ปุ่มสลับการอ่านล้นกันในภาษาอังกฤษ และคำอธิบายแผนที่บนมือถือถูกบีบ: ปุ่มได้แถวของตัวเองบนมือถือ
- เขตที่มีเฉพาะรายการซึ่งผูกกับรายการอื่น (17 เขต/อำเภอ) เคยขึ้นว่าไม่มีรายการ: ตอนนี้บอกว่ามีกี่รายการและไม่นับในยอด

## 4. ยังไม่ได้ตรวจ

- เว็บจริง: ยังไม่เผยแพร่ ผลในเครื่องไม่ใช่หลักฐานแทนหน้าเว็บจริง
- แผนที่ฐาน อาคาร 3 มิติ และภูมิประเทศกับข้อมูลจริง: การ render ในเครื่องไม่มี tiles ของ OpenFreeMap และข้อมูลความสูง มุมมองอาคารของรายการจึงยังไม่ได้เห็นกับอาคารจริง
- เบราว์เซอร์อื่น (Safari, Firefox) มือถือเครื่องจริง และโปรแกรมอ่านหน้าจอ
- ลิงก์แหล่งของรายการ: ตรวจรูปแบบและข้อมูลติดต่อในที่อยู่แล้ว ไม่ได้เปิดดูว่าหน้านั้นยังอยู่
- คำแปลอังกฤษเป็นฉบับร่าง ยังไม่มีคนตรวจ
- ไม่มีรายการใดตรวจหน้างาน และตำแหน่ง 862 จุดยังไม่ยืนยัน

## 5. Live

(ว่าง — เติมหลังเผยแพร่: `npm run verify:live` และการเดินหน้าเว็บจริงทั้งไทยและอังกฤษที่ 1440 และ 393 px)
