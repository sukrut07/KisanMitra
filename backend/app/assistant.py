"""Read-only tools. A language model can select an intent, never supply measurements."""

import os
from .locales import Locale
from typing import Literal

import httpx
from pydantic import BaseModel, Field

from .intelligence import FAO


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field(min_length=1, max_length=600)


class Question(BaseModel):
    question: str = Field(min_length=2, max_length=500)
    locale: Locale
    history: list[ChatTurn] = Field(default_factory=list, max_length=8)


class Intent(BaseModel):
    topic: Literal["weather", "water", "crop", "review", "unknown"]


WORDS = {
    "review": ("expert", "review", "response", "तज्ज्ञ", "विशेषज्ञ", "उत्तर", "जवाब"),
    "weather": ("weather", "rain", "forecast", "पाऊस", "हवामान", "बारिश", "मौसम"),
    "water": ("water", "irrigat", "पाणी", "सिंचन", "पानी", "सिंचाई"),
    "crop": ("crop", "sowing", "planting", "पीक", "पेरणी", "फसल", "बुवाई"),
}
WATER = {
    "gu":"દૈનિક પાણીની જરૂરિયાત સરખાવવા માટે અસરકારક વરસાદ અને સિંચાઈની કાર્યક્ષમતા દાખલ કરો.",
    "pa":"ਰੋਜ਼ਾਨਾ ਪਾਣੀ ਦੀ ਲੋੜ ਦੀ ਤੁਲਨਾ ਕਰਨ ਲਈ ਅਸਰਦਾਰ ਮੀਂਹ ਅਤੇ ਸਿੰਚਾਈ ਦੀ ਕੁਸ਼ਲਤਾ ਦਰਜ ਕਰੋ।",
    "kn":"ದಿನದ ನೀರಿನ ಅಗತ್ಯವನ್ನು ಹೋಲಿಸಲು ಪರಿಣಾಮಕಾರಿ ಮಳೆ ಮತ್ತು ನೀರಾವರಿ ದಕ್ಷತೆಯನ್ನು ನಮೂದಿಸಿ.",
    "ta":"தினசரி நீர்த் தேவையை ஒப்பிடப் பயனுள்ள மழையளவு மற்றும் பாசனத் திறனை உள்ளிடவும்.",
    "te":"రోజువారీ నీటి అవసరాన్ని పోల్చడానికి ప్రభావవంతమైన వర్షపాతం మరియు సాగునీటి సామర్థ్యాన్ని నమోదు చేయండి.",
    "bn":"দৈনিক জলের চাহিদা তুলনা করতে কার্যকর বৃষ্টিপাত ও সেচের দক্ষতা লিখুন।",
    "en": "The planner multiplies reference evapotranspiration by the crop coefficient. Enter effective rainfall and irrigation efficiency to compare daily volumes.",
    "mr": "पाणी नियोजक संदर्भ बाष्पोत्सर्जन आणि पीक गुणांक यांचा गुणाकार करतो. दैनंदिन पाण्याची तुलना करण्यासाठी प्रभावी पाऊस आणि सिंचन कार्यक्षमता भरा.",
    "hi": "पानी की योजना में संदर्भ वाष्पोत्सर्जन को फसल गुणांक से गुणा किया जाता है। दैनिक मात्रा की तुलना के लिए प्रभावी वर्षा और सिंचाई दक्षता भरें।",
}


def classify(q):
    key = os.getenv("GROQ_API_KEY")
    model = os.getenv("GROQ_MODEL")
    if key and model:
        try:
            payload = {
                "model": model,
                "temperature": 0,
                "max_tokens": 40,
                "response_format": {"type": "json_object"},
                "messages": [
                    {
                        "role": "system",
                        "content": "Classify a farm question. Return JSON with topic equal to weather, water, crop, review or unknown. Only classify.",
                    },
                    {"role": "user", "content": q},
                ],
            }
            response = httpx.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": "Bearer " + key},
                json=payload,
                timeout=5,
            )
            response.raise_for_status()
            parsed = Intent.model_validate_json(
                response.json()["choices"][0]["message"]["content"]
            )
            return parsed.topic, "Groq"
        except (ValueError, KeyError, IndexError, TypeError, httpx.HTTPError):
            pass
    for topic, words in WORDS.items():
        if any(word in q.casefold() for word in words):
            return topic, "local"
    return "unknown", "local"
