"""Extract architectural wall candidates from colored floor plans."""

import cv2
import numpy as np


def extract_structural_walls(image_bgr):
    """Return candidate wall centerlines in image pixel coordinates."""

    hsv = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2HSV)

    # Dark brown structural walls in the supplied architectural plan.
    lower_brown = np.array([5, 65, 35], dtype=np.uint8)
    upper_brown = np.array([28, 255, 185], dtype=np.uint8)

    brown_mask = cv2.inRange(
        hsv,
        lower_brown,
        upper_brown,
    )

    # Connect small interruptions in architectural linework.
    horizontal_kernel = cv2.getStructuringElement(
        cv2.MORPH_RECT, (13, 3)
    )
    vertical_kernel = cv2.getStructuringElement(
        cv2.MORPH_RECT, (3, 13)
    )

    horizontal = cv2.morphologyEx(
        brown_mask,
        cv2.MORPH_CLOSE,
        horizontal_kernel,
    )
    vertical = cv2.morphologyEx(
        brown_mask,
        cv2.MORPH_CLOSE,
        vertical_kernel,
    )

    mask = cv2.bitwise_or(horizontal, vertical)

    lines = cv2.HoughLinesP(
        mask,
        rho=1,
        theta=np.pi / 180,
        threshold=65,
        minLineLength=65,
        maxLineGap=22,
    )

    if lines is None:
        return []

    candidates = []

    for line in lines[:, 0]:
        x1, y1, x2, y2 = map(int, line)

        length = float(
            np.hypot(x2 - x1, y2 - y1)
        )

        if length < 65:
            continue

        candidates.append({
            "start": {"x": x1, "y": y1},
            "end": {"x": x2, "y": y2},
            "length_px": round(length, 2),
            "source": "opencv-structural",
        })

    return candidates
