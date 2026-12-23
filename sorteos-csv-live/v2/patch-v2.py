from pathlib import Path
import sys, hashlib
dist=Path(sys.argv[1]); assets=dist/'assets'; base=Path(__file__).parent
main=next(assets.glob("index-*sorteos-csv-v1.js"));portal=next(assets.glob("ClientPortal-*sorteos-csv-v1.js"))
assert hashlib.sha256(main.read_bytes()).hexdigest()=="3f4dfdfd9d5d0d536ced0c314239bf6589cfec0475f502736f102cc1b2c99e28"
assert hashlib.sha256(portal.read_bytes()).hexdigest()=="89210cebb85794d7a322aa886655072adf543202f739ece1564b504a1d36c808"
main2=main.name.replace("sorteos-csv-v1","sorteos-polish-v2");portal2=portal.name.replace("sorteos-csv-v1","sorteos-polish-v2")
s=main.read_text();assert s.count("giveaway-csv-v1.mjs")==1;assert s.count(portal.name)==2
(assets/main2).write_text(s.replace("giveaway-csv-v1.mjs","giveaway-csv-v2.mjs").replace(portal.name,portal2))
p=portal.read_text();assert p.count(main.name)==1;(assets/portal2).write_text(p.replace(main.name,main2))
(assets/"giveaway-csv-v2.mjs").write_text((base/"giveaway.mjs").read_text().replace("./model.mjs","./giveaway-model-v1.mjs"))
(assets/"giveaway-csv-v2.css").write_bytes((base/"giveaway.css").read_bytes())
index=dist/"index.html"; h=index.read_text();assert h.count(main.name)==1; index.write_text(h.replace(main.name,main2).replace("giveaway-csv-v1.css","giveaway-csv-v2.css"))
