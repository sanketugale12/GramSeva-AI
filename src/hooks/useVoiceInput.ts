import { useCallback, useEffect, useRef, useState } from 'react';
import { api, extractApiError } from '../services/api';
import type { AppLanguage } from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionErrorEventLike {
  error?: string;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const VOICE_COPY: Record<
  AppLanguage,
  {
    recording: string;
    transcribing: string;
    noSpeech: string;
    permissionDenied: string;
    noMic: string;
    micInUse: string;
    unsupported: string;
    networkFallback: string;
    genericError: string;
  }
> = {
  mr: {
    recording: 'बोलत रहा... पूर्ण झाल्यावर माइक बटण पुन्हा दाबा.',
    transcribing: 'तुमचा आवाज ओळखत आहे...',
    noSpeech: 'आवाज स्पष्ट ऐकू आला नाही. कृपया माइकजवळ स्पष्ट बोला आणि पुन्हा प्रयत्न करा.',
    permissionDenied: 'माइकची परवानगी नाकारली आहे. कृपया ब्राउझरमध्ये माइक (Microphone) परवानगी सुरू करा.',
    noMic: 'मायक्रोफोन आढळला नाही. कृपया तुमच्या डिव्हाइसचा माइक तपासा.',
    micInUse: 'माइक सध्या दुसऱ्या अ‍ॅपमध्ये वापरात आहे. कृपया ते बंद करून पुन्हा प्रयत्न करा.',
    unsupported: 'या डिव्हाइसवर आवाज रेकॉर्डिंग उपलब्ध नाही. कृपया प्रश्न टाइप करा.',
    networkFallback: 'ब्राउझर आवाज सेवा उपलब्ध नाही. कृपया प्रश्न टाइप करा.',
    genericError: 'आवाज ओळखताना अडचण आली. कृपया पुन्हा प्रयत्न करा किंवा प्रश्न टाइप करा.',
  },
  hi: {
    recording: 'बोलते रहें... पूरा होने पर माइक बटन फिर दबाएं।',
    transcribing: 'आपकी आवाज़ पहचानी जा रही है...',
    noSpeech: 'आवाज़ स्पष्ट नहीं सुनाई दी। कृपया माइक के पास स्पष्ट बोलें और पुनः प्रयास करें।',
    permissionDenied: 'माइक की अनुमति नहीं मिली है। कृपया ब्राउज़र में माइक्रोफ़ोन अनुमति चालू करें।',
    noMic: 'माइक्रोफ़ोन नहीं मिला। कृपया अपने डिवाइस का माइक जांचें।',
    micInUse: 'माइक किसी अन्य ऐप में उपयोग हो रहा है। कृपया उसे बंद करके पुनः प्रयास करें।',
    unsupported: 'इस डिवाइस पर वॉइस रिकॉर्डिंग उपलब्ध नहीं है। कृपया प्रश्न टाइप करें।',
    networkFallback: 'ब्राउज़र वॉइस सेवा उपलब्ध नहीं है। कृपया प्रश्न टाइप करें।',
    genericError: 'आवाज़ पहचानने में समस्या आई। कृपया पुनः प्रयास करें या टाइप करें।',
  },
  en: {
    recording: 'Listening... tap the mic button again when done.',
    transcribing: 'Recognizing your speech...',
    noSpeech: 'No clear speech was detected. Please speak closer to the mic and try again.',
    permissionDenied: 'Microphone permission is blocked. Please allow microphone access in your browser settings.',
    noMic: 'No microphone was found on this device.',
    micInUse: 'Microphone is busy in another app. Close it and try again.',
    unsupported: 'Voice recording is not supported in this browser. Please type your question.',
    networkFallback: 'Browser speech service is unavailable. Please type your question.',
    genericError: 'Could not recognize speech. Please try again or type your question.',
  },
};

function pickSupportedRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

export function useVoiceInput(options: {
  language: AppLanguage;
  onTranscript: (text: string) => void;
}) {
  const { language, onTranscript } = options;
  const copy = VOICE_COPY[language] || VOICE_COPY.mr;

  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState('');
  const [voiceError, setVoiceError] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const autoStopTimerRef = useRef<number | null>(null);
  const browserRecRef = useRef<SpeechRecognitionLike | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  const languageRef = useRef(language);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const cleanupTracks = useCallback(() => {
    if (autoStopTimerRef.current !== null) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore cleanup error
      }
      try {
        browserRecRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
      cleanupTracks();
    };
  }, [cleanupTracks]);

  const startBrowserSpeechFallback = useCallback(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    const currentCopy = VOICE_COPY[languageRef.current] || VOICE_COPY.mr;

    if (!SpeechRec) {
      setVoiceError(true);
      setVoiceMessage(currentCopy.unsupported);
      return;
    }

    const rec = new SpeechRec();
    browserRecRef.current = rec;
    rec.lang = languageRef.current === 'mr' ? 'mr-IN' : languageRef.current === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    setIsRecording(true);
    setVoiceError(false);
    setVoiceMessage(currentCopy.recording);

    rec.onresult = (ev) => {
      const spoken = (ev.results?.[0]?.[0]?.transcript || '').trim();
      setIsRecording(false);
      if (spoken) {
        setVoiceMessage('');
        setVoiceError(false);
        onTranscriptRef.current(spoken);
      } else {
        setVoiceError(true);
        setVoiceMessage(currentCopy.noSpeech);
      }
    };

    rec.onerror = (ev) => {
      setIsRecording(false);
      setVoiceError(true);
      const errCode = ev?.error || '';
      if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
        setVoiceMessage(currentCopy.permissionDenied);
      } else if (errCode === 'audio-capture') {
        setVoiceMessage(currentCopy.noMic);
      } else if (errCode === 'no-speech') {
        setVoiceMessage(currentCopy.noSpeech);
      } else if (errCode === 'network') {
        setVoiceMessage(currentCopy.networkFallback);
      } else {
        setVoiceMessage(currentCopy.genericError);
      }
    };

    rec.onend = () => {
      setIsRecording(false);
      browserRecRef.current = null;
    };

    try {
      rec.start();
    } catch {
      setIsRecording(false);
      setVoiceError(true);
      setVoiceMessage(currentCopy.genericError);
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      return;
    }
    if (browserRecRef.current) {
      try {
        browserRecRef.current.stop();
      } catch {
        // ignore
      }
      setIsRecording(false);
    }
  }, []);

  const toggleVoice = useCallback(async () => {
    if (isTranscribing) return;
    if (isRecording) {
      stopRecording();
      return;
    }

    const currentCopy = VOICE_COPY[languageRef.current] || VOICE_COPY.mr;
    setVoiceError(false);
    setVoiceMessage('');

    const canRecord =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined';

    if (!canRecord) {
      startBrowserSpeechFallback();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeType = pickSupportedRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onerror = () => {
        cleanupTracks();
        setIsRecording(false);
        setIsTranscribing(false);
        setVoiceError(true);
        setVoiceMessage(currentCopy.genericError);
      };

      recorder.onstop = async () => {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];
        mediaRecorderRef.current = null;
        cleanupTracks();
        setIsRecording(false);

        if (blob.size < 400) {
          setVoiceError(true);
          setVoiceMessage(currentCopy.noSpeech);
          return;
        }

        setIsTranscribing(true);
        setVoiceError(false);
        setVoiceMessage(currentCopy.transcribing);

        try {
          const formData = new FormData();
          const ext = finalMime.includes('mp4') ? 'mp4' : finalMime.includes('ogg') ? 'ogg' : 'webm';
          formData.append('audio', blob, `voice-query.${ext}`);
          formData.append('language', languageRef.current);

          const res = await api.post<{ text: string }>('/ai/transcribe', formData, {
            timeout: 30000,
          });
          const transcript = (res.data.text || '').trim();
          if (!transcript) {
            setVoiceError(true);
            setVoiceMessage(currentCopy.noSpeech);
            return;
          }
          setVoiceMessage('');
          setVoiceError(false);
          onTranscriptRef.current(transcript);
        } catch (err) {
          setVoiceError(true);
          setVoiceMessage(extractApiError(err, currentCopy.genericError));
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start(250);
      setIsRecording(true);
      setVoiceError(false);
      setVoiceMessage(currentCopy.recording);

      // Automatically stop after 15 seconds so rural users on mobile don't leave mic open
      autoStopTimerRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
      }, 15000);
    } catch (err) {
      cleanupTracks();
      setIsRecording(false);
      setVoiceError(true);
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        setVoiceMessage(currentCopy.permissionDenied);
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setVoiceMessage(currentCopy.noMic);
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setVoiceMessage(currentCopy.micInUse);
      } else {
        setVoiceMessage(currentCopy.genericError);
      }
    }
  }, [cleanupTracks, isRecording, isTranscribing, startBrowserSpeechFallback, stopRecording]);

  const clearVoiceMessage = useCallback(() => {
    setVoiceMessage('');
    setVoiceError(false);
  }, []);

  return {
    isRecording,
    isTranscribing,
    voiceMessage: voiceMessage || (isRecording ? copy.recording : isTranscribing ? copy.transcribing : ''),
    voiceError,
    toggleVoice,
    stopRecording,
    clearVoiceMessage,
  };
}
