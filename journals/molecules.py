from rdkit import Chem
from rdkit.Chem import AllChem
from rdkit.Chem.Draw import rdMolDraw2D
import re,json
M={"penicillin":"CC1(C)SC2C(NC(=O)Cc3ccccc3)C(=O)N2C1C(=O)O","atp":"Nc1ncnc2c1ncn2C1OC(COP(=O)(O)OP(=O)(O)OP(=O)(O)O)C(O)C1O","caffeine":"Cn1cnc2c1c(=O)n(C)c(=O)n2C","cholesterol":"CC(C)CCCC(C)C1CCC2C1(C)CCC1C2CC=C2CC(O)CCC12C",
"heme":"C=CC1=C(C)C2=CC3=NC(=CC4=NC(=CC5=C(C)C(CCC(=O)O)=C(N5)C=C1N2)C(CCC(=O)O)=C4C)C(C)=C3C=C","dopamine":"NCCc1ccc(O)c(O)c1","quinine":"COc1ccc2nccc(C(O)C3CC4CCN3CC4C=C)c2c1","morphine":"CN1CCC23C4Oc5c2c(CC1C3C=CC4O)ccc5O",
"retinal":"CC1=C(C(C)(C)CCC1)C=CC(C)=CC=CC(C)=CC=O","glucose":"OCC1OC(O)C(O)C(O)C1O","folate":"Nc1nc2ncc(CNc3ccc(cc3)C(=O)NC(CCC(=O)O)C(=O)O)nc2c(=O)[nH]1","indigo":"O=C1C(=C2Nc3ccccc3C2=O)Nc2ccccc12","taxol_core":"CC1=C2C(OC(C)=O)C(=O)C3(C)C(O)CC4OCC4(OC(C)=O)C3C(OC(=O)c3ccccc3)C(O)(CC1O)C2(C)C"}
out={}
for n,s in M.items():
    m=Chem.MolFromSmiles(s); AllChem.Compute2DCoords(m)
    d=rdMolDraw2D.MolDraw2DSVG(-1,-1); o=d.drawOptions(); o.useBWAtomPalette(); o.clearBackground=False; o.bondLineWidth=3; o.fixedBondLength=40; o.padding=.03; o.multipleBondOffset=.14; o.fixedFontSize=23; o.additionalAtomLabelPadding=.08
    d.DrawMolecule(m); d.FinishDrawing(); v=d.GetDrawingText()
    pts=[[d.GetDrawCoords(i).x,d.GetDrawCoords(i).y] for i in range(m.GetNumAtoms())]; bonds=[[b.GetBeginAtomIdx(),b.GetEndAtomIdx()] for b in m.GetBonds()]
    w,h=map(float,re.search(r"viewBox='0 0 ([\d.]+) ([\d.]+)'",v).groups()); body=v[v.index("<!-- END OF HEADER -->")+22:v.rindex("</svg>")]
    body=body.replace("#000000","currentColor"); out[n]=dict(w=w,h=h,svg=body,pts=pts,bonds=bonds); print(n,w,h)
json.dump(out,open("mols.json","w"))
