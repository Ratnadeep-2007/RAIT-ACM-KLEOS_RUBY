import os
import sys
import numpy as np
import sounddevice as sd
from faster_whisper import WhisperModel

def main():
    print("Initializing Whisper model ('tiny') on CPU...")
    # Initialize the model
    model = WhisperModel("tiny", device="cpu", compute_type="int8")
    print("Model initialized successfully.")

    fs = 16000     # Whisper expects 16kHz audio sample rate
    duration = 6   # Record for 6 seconds

    print("\n" + "="*50)
    print("  FASTER-WHISPER LIVE MICROPHONE TEST")
    print("="*50)
    print(f"This script will record for {duration} seconds from your default microphone.")
    
    try:
        input("\nPress ENTER to start recording...")
    except KeyboardInterrupt:
        print("\nCancelled.")
        return

    print("\n🔴 RECORDING STARTED... Speak now!")
    try:
        # Record mono channel audio
        audio = sd.rec(int(duration * fs), samplerate=fs, channels=1, dtype='float32')
        # Display a simple ticking clock visual
        for i in range(duration, 0, -1):
            sys.stdout.write(f"\rTime remaining: {i} seconds... ")
            sys.stdout.flush()
            sd.sleep(1000)
            
        sd.wait() # Ensure recording has completed
        print("\n🟢 RECORDING COMPLETED. Transcribing...")

        # Flatten array for faster-whisper input
        audio_data = audio.flatten()

        # Run transcription
        segments, info = model.transcribe(audio_data, beam_size=5)

        print("\n" + "-"*30 + " TRANSCRIPTION RESULT " + "-"*30)
        print(f"Language detected: '{info.language}' (Confidence: {info.language_probability:.2f})")
        print("-"*82)
        
        has_text = False
        for segment in segments:
            has_text = True
            print(f"[{segment.start:.2f}s -> {segment.end:.2f}s]: {segment.text}")
            
        if not has_text:
            print("[No speech detected. Make sure your microphone is working and not muted.]")
            
        print("-"*82 + "\n")

    except Exception as e:
        print(f"\nAn error occurred: {e}")
        print("Please verify that a microphone is connected and authorized on your system.")

if __name__ == "__main__":
    main()
