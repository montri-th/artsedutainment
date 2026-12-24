# CityMETER Arts and Edutainment — Developer Handoff

รุ่น 0.1.2 · 25 ธ.ค. 2569 · ทะเบียนวิจัยอ่าน 25 ธ.ค. 2569 · สร้างและตรวจในเครื่องแล้ว ยังไม่เผยแพร่ ณ วันที่ของรุ่นนี้

เริ่มอ่าน `handoff/README.md` จากนั้น Product Statement (`PRODUCT_STATEMENT.md` + `handoff/product-statement.json`), Product Brief และ Implementation Plan ในโฟลเดอร์ `handoff` ทั้ง `.md` และ `.json` ใช้คู่กัน ในชุดส่งต่อแบบ zip ไฟล์ทั้งหมดอยู่ใต้ `source/`

รัน `npm test` และ `npm start` เปิด http://127.0.0.1:4202/

ชุดนี้มี source code (ES modules มีคอมเมนต์สัญญาทุกโมดูล), ข้อมูล (ดัชนีเขต/อำเภอ + ขอบเขต 77 จังหวัด + รายการ 1,307 แถวพร้อมสถานะ + สถานี), assets, unit tests บนข้อมูลจริง, JSON Schema 1.5.0, acceptance criteria A1–A16, สคริปต์สร้างข้อมูลและสคริปต์ตรวจ ไม่มีไฟล์ export ของชีตวิจัย

ที่อยู่ที่เตรียมไว้ (ยังไม่เผยแพร่): https://montri-th.github.io/artsedutainment/
Repository ที่เตรียมไว้: https://github.com/montri-th/artsedutainment

สิ่งที่ต้องรู้ก่อนแก้: หน้านี้แสดงทุกรายการของทะเบียนพร้อมสถานะตามที่เจ้าของขอ หัวข้อบอกสองตัวเลขคู่กัน (รายการในทะเบียน · รายการที่ผ่านกติกานับ) และแถวจากแหล่งที่มีเงื่อนไขสิทธิ์ไม่เผยแพร่ในรูปใดเลย รายละเอียดอยู่ใน `DATA_METHOD.md` §2 และ §8

`RELEASE_RECEIPT.json` (ถ้ามีในชุด) ผูกชุดส่งต่อกับ commit และผลตรวจเว็บจริง ส่วน `evidence/` เป็นหลักฐานหน้าจอและผลเทียบ hash ของไฟล์บนเว็บ แยกจาก source ที่ commit แล้ว
