Run a direct, immediate model prediction
This is the simplest way to show the model working. In Swagger, expand POST /predict, click Try it out, paste the JSON below, and click Execute.
{
  "location": "Exhibition Direct Test 01",
  "district": "Cachar",
  "ph": 7.1,
  "turbidity": 10,
  "tds": 150,
  "chlorine": 0.5,
  "fluoride": 0.5,
  "nitrate": 5,
  "coliform": 2,
  "temperature": 28,
  "symptoms": ["fever", "diarrhea"]
}
Or run it in PowerShell:
$predictPayload = @{
  location = "Exhibition Direct Test 01"
  district = "Cachar"
  ph = 7.1
  turbidity = 10
  tds = 150
  chlorine = 0.5
  fluoride = 0.5
  nitrate = 5
  coliform = 2
  temperature = 28
  symptoms = @("fever", "diarrhea")
} | ConvertTo-Json -Depth 5

Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:8000/predict" `
  -ContentType "application/json" `
  -Body $predictPayload
The response should include:
{
  "prediction": {
    "predicted_disease": "a model label",
    "predicted_at": "timestamp",
    "feature_vector": {}
  }
}
The classifier’s labels, based on the training data in this repo, are cholera, diarrhea, gastroenteritis, and typhoid. The exact output depends on the input; don’t promise the same disease for every test. This endpoint saves both its input and prediction in Atlas.

Limit: /predict doesn’t currently accept a water-source field. The model has a water-source feature, but this endpoint sends it as blank.
3. Test the website’s report-to-prediction workflow
This demonstrates the more realistic workflow: collect water measurements, collect symptoms, match the reports, run the model in the background, and save the result.
1. Sign in as the ASHA Worker demo user:
   Email: asha@paanicare.com
   Password: asha123
2. Click Report Water Quality. Enter fictional measurements. Use a recognizable location and district, for example:
   Location: Exhibition Site 01
   District: Cachar
   Source: Well water
   pH: 7.1
   Turbidity: 10
   TDS: 150
   Chlorine: 0.5
   Fluoride: 0.5
   Nitrate: 5
   Coliform: 2
   Temperature: 28
3. Submit the water report.
4. Click Report Symptoms. Submit fictional symptoms using the exact same location text:
   Patient: Fictional Patient 01
   Location: Exhibition Site 01
   Symptoms: fever, diarrhea
   Severity: moderate
5. Wait a few seconds. The /report response says the report was saved; it does not include the prediction. The backend attempts the prediction in the background by matching a symptom report to the most recent water report with the same location.
The backend logic is in [app.py](C:/Users/hp/Desktop/Aquashield/AQUASHIELD-1/backend/app.py) and [merger.py](C:/Users/hp/Desktop/Aquashield/AQUASHIELD-1/backend/services/merger.py). If the reports were saved but no prediction appears, check the Uvicorn window for merge error and confirm the location strings match.

You can also simulate that same flow using Swagger’s POST /report twice. First submit the water report:
{
  "water": {
    "location": "Exhibition Site 01",
    "district": "Cachar",
    "primary_water_source": "Well water",
    "ph": 7.1,
    "turbidity": 10,
    "tds": 150,
    "chlorine": 0.5,
    "fluoride": 0.5,
    "nitrate": 5,
    "coliform": 2,
    "temperature": 28
  },
  "meta": {
    "source": "exhibition",
    "type": "water_report"
  }
}
Then submit the symptoms with the same location:
{
  "patient": {
    "patientName": "Fictional Patient 01",
    "location": "Exhibition Site 01",
    "symptoms": ["fever", "diarrhea"],
    "severity": "moderate"
  },
  "meta": {
    "source": "exhibition",
    "type": "symptom_report"
  }
}
Each request should return {"status":"ok"}. The symptom request’s success means it was saved; check Atlas after a few seconds to confirm whether the background prediction was also created.
4. View live prediction summaries
In Swagger, try these endpoints:
- GET /api/hotspots with days=7 and threshold=1. This groups saved predictions by district, location, and disease. Start with no disease or district filters.
- GET /api/district-disease-stats with district=Cachar. This shows predictions counted for that district in the last seven days.
A hotspot query can return an empty list if its filters don’t match your submitted prediction. For example, asking for Hepatitis A in Jorhat won’t find your earlier diarrhea prediction in Cachar.

Then click Disease Mapping in the website. The ML Hotspots (saved predictions) table and its map circles use saved prediction summaries. Use a district supported by the map, such as Cachar, if you want a map marker. Some other content on that page is still sample content.

The Alerts page reads real hotspots too, but requests a threshold of five. One prediction can appear in Disease Mapping and still produce no alert. Don’t interpret that as a failed prediction.
5. Confirm persistence in Atlas
Open MongoDB Atlas and go to Browse Collections → nirogya_db. Check these collections:
Collection	What to look for
raw_reports	Original request payloads
water_reports	Water measurements submitted through /report
symptom_reports	Symptom reports submitted through /report
prediction_reports	Disease label, timestamp, and feature vector
users	Accounts created through registration or admin tools


The clearest evidence that the model processed a report is a new document in prediction_reports with features.predicted_disease, features.predicted_at, and features.feature_vector.

There is no GET /prediction_reports endpoint in this project, so use Atlas Data Explorer to inspect individual prediction documents. The hotspots endpoint gives you a grouped summary, not the full prediction record.

