# Voice input and playback

In the farmer diary, crop observation form, or assistant, select the microphone to dictate in the current workspace language. Review or edit the transcript before submitting it. English, Marathi, and Hindi use the en-IN, mr-IN, and hi-IN recognition locales.

The browser recognizer starts directly from the microphone button. On browsers without a recognizer, the app checks the authenticated voice status endpoint. When BHASHINI is configured, it requests microphone permission, records up to one minute, and converts the result into mono 16 kHz PCM WAV for transcription. Leaving the form releases the microphone. Typed entry remains available on every device.

Farmer reply playback tries server synthesis and then the device speech engine. The public phone preview reads its selected example using the device speech engine. A Stop button cancels playback. Language availability depends on the installed voices and browser.

The backend reads BHASHINI_USER_ID, BHASHINI_API_KEY and BHASHINI_PIPELINE_ID. Use HTTPS or localhost for browser microphone access. Automated tests exercise the browser interfaces and recorded WAV upload with simulated audio. Physical microphone recognition quality and live BHASHINI responses require separate testing.
