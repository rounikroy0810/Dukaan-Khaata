# Dukaan Khata
Voice-first credit ledger (khata) for small Indian shopkeepers. Speak in Hindi/Hinglish; the khata updates itself.

## Run
    docker compose up --build
Open http://localhost:3000 (use Chrome for the mic; Wispr Flow dictation also works in the text box).

## Voice commands
- Ramesh ko 200 ka udhaar diya
- Sita ne 500 wapas kiye
- Ramesh ka kitna baaki hai
- Kisne 30 din se paisa nahi diya
- 2 kilo chawal, 1 tel, Ramesh ke khate me
- Last entry hata do / Aaj ka hisaab batao
- Bhajan atta ka new stock aaya hai 90 kg
- Bhajan atta ka price update kar do 370 for 10 kg
- Bhajan atta 1 kg ka rate kitna hai / Chawal ka rate kya hai (answers from the last saved rate)
- Bhajan atta ka naam badal ke Premium atta kar do / Ramesh ka naam badal ke Ramesh Kumar kar do (or tap the ✎ button)
- Chawal stock me hai kya / Stock me kya kya hai
- Rahul ne 1 kg chawal aur 3 kg atta kharida (cash sale: counted in today's sales, not in khata)
- ...kharida udhari me / then "isko udhari me daal do" or "Rahul ke khate me daal do" (moves it into the khata; new customers are created)
- Rahul ne kya kya kharida / Aaj kisne kya kharida (purchase record; also shown in the "Kharid ka record" section with name, date, items and amount)
- Rahul ne kya kharida / Kharid ka record dikhao (full list is also on screen); tap ₹ next to an item to change its rate
- Atta kitna bacha hai / Kya khatam hone wala hai
Bills reduce stock automatically. Every entry shows a confirmation card first. Say "Nahi, 300 tha" to correct the amount.

Data is stored in the browser (localStorage). Use Export/Import for backups.

## Without Docker (Windows)
Double-click `start.bat` (needs Python), then use Chrome at http://localhost:3000.
Mic notes: allow microphone in the address bar; pick "English (India)" if Hindi is not picked up well. The text box always works as a fallback.
