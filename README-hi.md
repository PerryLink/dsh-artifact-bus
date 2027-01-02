<div align="center">

# dsh-artifact-bus

**DSH के लिए SHA-256 कंटेंट-एड्रेस्ड आर्टिफ़ैक्ट बस: बड़े डेटा को सीधे चैट में डालने के बजाय `artifactId` हैंडल और `<= 8 KB` स्लाइस रीडिंग के साथ सुरक्षित क्रॉस-प्लगइन हैंडऑफ़**

> Digital Staff Hub (DSH) `0.4.x` के लिए · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-artifact-bus`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · **हिन्दी** · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

## मुख्य विशेषताएँ

- **SHA-256 कंटेंट एड्रेसिंग व एटॉमिक लेखन**: `artifact_put` फ़ाइलों को `.tmp` + एटॉमिक `rename` से स्थानीय रूप से सहेजता है और डुप्लिकेट हटाता है।
- **सीमित स्लाइस रीडिंग**: `artifact_read_slice` प्रति कॉल `<= 8 KB` की सख्त सीमा के साथ लाइन या बाइट ऑफ़सेट से खंड पढ़ता है।
- **क्रॉस-प्लगइन सेवा अनुबंध**: `ctx.provide('perrylinkArtifactBus', service)` और `./contract` से प्लगइन्स के बीच हैंडल साझा करें।
- **TTL और कोटा गार्बेज कलेक्शन**: `artifact_gc` ड्राई-रन प्रीव्यू के साथ पुराने मध्यवर्ती फ़ाइलों को साफ करता है।

## त्वरित शुरुआत

अपने DSH प्रोफ़ाइल में प्लगइन इंस्टॉल करें:

```bash
dsh plugin --profile <name> add dsh-artifact-bus
```

DSH सत्र में `artifact_put` से `artifactId` प्राप्त करें और आवश्यकतानुसार `artifact_get_meta`, `artifact_read_slice` या `artifact_gc` चलाएँ।

## टूल सूची

| टूल | सीमा | विवरण |
| :--- | :--- | :--- |
| `artifact_put` | R1 स्थानीय लेखन | टेक्स्ट या स्थानीय फ़ाइल को बस में लिखता है और `artifactId` व SHA-256 लौटाता है |
| `artifact_get_meta` | R0 स्थानीय रीड-ओनली | किसी `artifactId` का आकार, MIME प्रकार, हैश, TTL और टैग जांचता है |
| `artifact_read_slice` | R0 स्थानीय रीड-ओनली | लाइन या बाइट ऑफ़सेट से सीमित खंड पढ़ता है (`<= 8 KB`) |
| `artifact_gc` | R1 स्थानीय लेखन | अवधि समाप्त या सीमा से अधिक पुराने आर्टिफ़ैक्ट साफ करता है (ड्राई-रन सहित) |

## कॉन्फ़िगरेशन

यह प्लगइन ज़ीरो-कॉन्फ़िगरेशन (`cordis.patch.yml` में केवल `perrylink-artifact-bus` पंजीकरण) है और इसमें कोई API कुंजी या बाहरी क्रेडेंशियल नहीं चाहिए।

## सुरक्षा और आइसोलेशन

- **निष्पादन आइसोलेशन (`Plugin Local-Only`)**: कोई बाहरी नेटवर्क कॉल या नेटिव डिपेंडेंसी नहीं; सभी डेटा स्थानीय डिस्क पर रहता है।
- **एंड-टू-एंड डेटा सीमा (`Egress: Unknown (Host-Managed)`)**: `artifact_read_slice` द्वारा लौटाए गए अंश होस्ट LLM संदर्भ में जाते हैं।
- **मध्यवर्ती भंडारण दायरा**: दीर्घकालिक संग्रह के लिए स्थायी डायरेक्टरी में एक्सपोर्ट करें।

## दस्तावेज़ और लाइसेंस

- मार्केट विवरण: [docs/MARKET-en.md](docs/MARKET-en.md) · [docs/MARKET-zh.md](docs/MARKET-zh.md)
- स्क्रीनशॉट स्टोरीबोर्ड: [docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- लाइसेंस: [LICENSE](LICENSE)
