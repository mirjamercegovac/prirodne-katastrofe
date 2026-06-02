import pandas as pd

input_file = "public_emdat_custom_request.xlsx"

df = pd.read_excel(input_file)

df = df[
    (df["Start Year"] >= 1970) &
    (df["Start Year"] <= 2025)
]

columns_to_keep = [
    "DisNo.",
    "ISO",
    "Country",
    "Region",
    "Disaster Subgroup",
    "Disaster Type",
    "Disaster Subtype",
    "Location",
    "Start Year",
    "Start Month",
    "Start Day",
    "Magnitude",
    "Magnitude Scale",
    "Total Deaths",
    "No. Injured",
    "No. Homeless",
    "Total Affected",
    "Total Damage, Adjusted ('000 US$)"
]

df = df[columns_to_keep]

df = df.rename(columns={
    "DisNo.": "id",
    "ISO": "iso",
    "Country": "country",
    "Region": "region",
    "Disaster Subgroup": "disaster_subgroup",
    "Disaster Type": "disaster_type",
    "Disaster Subtype": "disaster_subtype",
    "Location": "location",
    "Start Year": "year",
    "Start Month": "month",
    "Start Day": "day",
    "Magnitude": "magnitude",
    "Magnitude Scale": "magnitude_scale",
    "Total Deaths": "deaths",
    "No. Injured": "injured",
    "No. Homeless": "homeless",
    "Total Affected": "affected",
    "Total Damage, Adjusted ('000 US$)": "damage"
})

numeric_columns = [
    "year",
    "month",
    "day",
    "magnitude",
    "deaths",
    "injured",
    "homeless",
    "affected",
    "damage"
]
# prazno ne postaje 0, nego ostaje kao nepoznato, Python je pretvara u NaN
for column in numeric_columns:
    df[column] = pd.to_numeric(df[column], errors="coerce")

df = df.dropna(subset=[
    "id",
    "iso",
    "country",
    "region",
    "disaster_subgroup",
    "disaster_type",
    "year"
])

df["decade"] = (df["year"] // 10) * 10

df.to_csv("natural_disasters_clean.csv", index=False, encoding="utf-8")
df.to_json("natural_disasters_clean.json", orient="records", force_ascii=False, indent=2)

print("Obrada je završena.")
print("Broj zapisa nakon obrade:", len(df))
print(df.head())