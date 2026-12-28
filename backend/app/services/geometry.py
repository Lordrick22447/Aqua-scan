"""Roof area from geographic coordinates."""

from pyproj import Geod
from shapely.geometry import Polygon

_WGS84 = Geod(ellps="WGS84")
MAX_ROOF_AREA_M2 = 100_000


class InvalidPolygonError(ValueError):
    pass


def roof_area_m2(points: list[tuple[float, float]]) -> float:
    """Geodesic (WGS84 ellipsoid) area of a ring of (latitude, longitude) points.

    This is the horizontal footprint, which is the correct catchment area for
    vertical rainfall whatever the roof pitch.
    """
    if len(points) > 1 and points[0] == points[-1]:
        points = points[:-1]
    if len(set(points)) < 3:
        raise InvalidPolygonError("Mark at least three different roof corners.")
    lons = [lon for _, lon in points]
    lats = [lat for lat, _ in points]
    if not Polygon(zip(lons, lats)).is_valid:
        raise InvalidPolygonError("The roof outline crosses itself. Move or remove a corner.")
    area = abs(_WGS84.polygon_area_perimeter(lons, lats)[0])
    if area < 1:
        raise InvalidPolygonError("The outlined area is smaller than 1 m².")
    if area > MAX_ROOF_AREA_M2:
        raise InvalidPolygonError("The outlined area is too large to be a single roof.")
    return area
