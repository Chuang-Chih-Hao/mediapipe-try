import random
import os
import time
from collections import Counter, deque

import cv2
import mediapipe as mp
import numpy as np
from PIL import Image, ImageDraw, ImageFont


GESTURES = ("Rock", "Paper", "Scissors")
GESTURE_LABELS = {
    "Rock": "石頭",
    "Paper": "布",
    "Scissors": "剪刀",
    "Unknown": "未辨識",
}


def open_camera():
    preferred_backend = getattr(cv2, "CAP_DSHOW", None)
    for index in (0, 1):
        if preferred_backend is not None:
            capture = cv2.VideoCapture(index, preferred_backend)
        else:
            capture = cv2.VideoCapture(index)

        if capture.isOpened():
            capture.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
            capture.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)
            return capture

    return None


def recognize_gesture(hand_landmarks):
    landmarks = hand_landmarks.landmark
    finger_checks = ((8, 6), (12, 10), (16, 14), (20, 18))
    fingers_up = [int(landmarks[tip].y < landmarks[pip].y) for tip, pip in finger_checks]

    if fingers_up == [0, 0, 0, 0]:
        return "Rock"
    if fingers_up == [1, 1, 0, 0]:
        return "Scissors"
    if sum(fingers_up) >= 4:
        return "Paper"
    return "Unknown"


def check_winner(player, computer):
    if player == computer:
        return "平手"
    if (
        (player == "Rock" and computer == "Scissors")
        or (player == "Scissors" and computer == "Paper")
        or (player == "Paper" and computer == "Rock")
    ):
        return "你贏了"
    return "電腦贏了"


def get_stable_gesture(history):
    valid_gestures = [gesture for gesture in history if gesture in GESTURES]
    if len(valid_gestures) < 5:
        return "Unknown"

    gesture, count = Counter(valid_gestures).most_common(1)[0]
    if count >= 4 and count / len(valid_gestures) >= 0.6:
        return gesture
    return "Unknown"


def draw_text(img, text, position, scale=0.9, color=(255, 255, 255), thickness=2):
    font_candidates = [
        r"C:\Windows\Fonts\msjh.ttc",
        r"C:\Windows\Fonts\msjhbd.ttc",
        r"C:\Windows\Fonts\simhei.ttf",
        r"C:\Windows\Fonts\simsun.ttc",
        r"C:\Windows\Fonts\mingliu.ttc",
    ]

    font_size = max(16, int(24 * scale))
    font_path = next((path for path in font_candidates if os.path.exists(path)), None)

    if font_path is None:
        cv2.putText(img, text, position, cv2.FONT_HERSHEY_SIMPLEX, scale, color, thickness, cv2.LINE_AA)
        return

    rgb_img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    pil_img = Image.fromarray(rgb_img)
    draw = ImageDraw.Draw(pil_img)
    font = ImageFont.truetype(font_path, font_size)
    x, y = position

    if thickness > 1:
        for offset_x in range(-1, 2):
            for offset_y in range(-1, 2):
                if offset_x == 0 and offset_y == 0:
                    continue
                draw.text((x + offset_x, y + offset_y), text, font=font, fill=(0, 0, 0))

    draw.text((x, y), text, font=font, fill=(color[2], color[1], color[0]))
    converted = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
    img[:, :] = converted


def main():
    mp_hands = mp.solutions.hands
    mp_draw = mp.solutions.drawing_utils

    hands = mp_hands.Hands(
        max_num_hands=1,
        model_complexity=0,
        min_detection_confidence=0.65,
        min_tracking_confidence=0.65,
    )

    cap = open_camera()
    if cap is None:
        print("無法開啟攝像頭，請確認攝像頭已接上且未被其他程式佔用。")
        return

    gesture_history = deque(maxlen=12)
    round_player_choice = ""
    round_computer_choice = ""
    round_result = ""
    show_result_until = 0.0
    last_round_time = 0.0

    try:
        while True:
            success, img = cap.read()
            if not success:
                print("無法讀取視訊鏡頭。")
                break

            img = cv2.flip(img, 1)
            img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
            results = hands.process(img_rgb)

            current_gesture = "Unknown"
            if results.multi_hand_landmarks:
                hand_landmarks = results.multi_hand_landmarks[0]
                mp_draw.draw_landmarks(img, hand_landmarks, mp_hands.HAND_CONNECTIONS)
                current_gesture = recognize_gesture(hand_landmarks)

            gesture_history.append(current_gesture)
            stable_gesture = get_stable_gesture(gesture_history)

            key = cv2.waitKey(1) & 0xFF
            now = time.time()

            if key == ord("q"):
                break

            if key == ord(" ") and now - last_round_time > 0.8:
                last_round_time = now
                if stable_gesture in GESTURES:
                    round_player_choice = stable_gesture
                    round_computer_choice = random.choice(GESTURES)
                    round_result = check_winner(round_player_choice, round_computer_choice)
                    show_result_until = now + 2.5
                else:
                    round_player_choice = ""
                    round_computer_choice = ""
                    round_result = "請先做出石頭、布或剪刀"
                    show_result_until = now + 2.0

            if now > show_result_until:
                round_player_choice = ""
                round_computer_choice = ""
                round_result = ""

            draw_text(img, "攝像頭猜拳遊戲", (20, 40), scale=1.0, color=(0, 220, 255), thickness=3)
            draw_text(img, f"目前手勢: {GESTURE_LABELS.get(current_gesture, '未辨識')}", (20, 85), color=(255, 255, 0))
            draw_text(img, f"穩定手勢: {GESTURE_LABELS.get(stable_gesture, '未辨識')}", (20, 125), color=(180, 255, 180))
            draw_text(img, "按空白鍵出拳，按 Q 離開", (20, 165), scale=0.8, color=(220, 220, 220))

            if now < show_result_until:
                draw_text(img, f"你的出拳: {GESTURE_LABELS.get(round_player_choice, round_player_choice)}", (20, 225), scale=1.0, color=(255, 180, 120))
                draw_text(img, f"電腦出拳: {GESTURE_LABELS.get(round_computer_choice, round_computer_choice)}", (20, 270), scale=1.0, color=(120, 180, 255))
                draw_text(img, f"結果: {round_result}", (20, 320), scale=1.2, color=(80, 255, 120), thickness=3)

            cv2.imshow("Rock Paper Scissors VS Computer", img)
    finally:
        hands.close()
        cap.release()
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()