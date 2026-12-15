import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Maximize2,
  BedDouble,
  Bath,
} from "lucide-react";
import {
  HOME_PACKAGES,
  validateHome,
  type PackageId,
} from "../data/homePackages";
import "./HomePackagesPage.css";

export default function HomePackagesPage() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<PackageId>("premium");
  const [squareFeet, setSquareFeet] = useState(2000);
  const [bedrooms, setBedrooms] = useState(3);
  const [bathrooms, setBathrooms] = useState(2);

  const pkg = HOME_PACKAGES[selected];
  const errors = validateHome(
    selected,
    squareFeet,
    bedrooms,
    bathrooms,
  );

  function choose(id: PackageId) {
    const next = HOME_PACKAGES[id];
    setSelected(id);
    setSquareFeet(next.minSquareFeet);
    setBedrooms(Math.min(3, next.maxBedrooms));
    setBathrooms(Math.min(2, next.maxBathrooms));
  }

  function continueDesigning() {
    if (errors.length) return;

    localStorage.setItem(
      "techuvo-home-configuration-v1",
      JSON.stringify({
        packageId: selected,
        squareFeet,
        bedrooms,
        bathrooms,
        upgrades: [],
      }),
    );

    navigate("/starter-designs");
  }

  return (
    <main className="home-packages">
      <header className="home-packages-nav">
        <button onClick={() => navigate("/start")}>
          <ArrowLeft size={18} />
          Back
        </button>
        <div className="home-packages-logo">
          techuvo <span>architect</span>
        </div>
        <span>RESIDENTIAL COLLECTION</span>
      </header>

      <section className="home-packages-intro">
        <div className="home-packages-eyebrow">
          THE RESIDENTIAL COLLECTION
        </div>
        <h1>Find your foundation.</h1>
        <p>
          Two distinct ways to create a home that feels
          entirely your own. Choose your collection,
          explore architectural designs, and personalize
          every detail.
        </p>
      </section>

      <section className="home-packages-grid">
        {Object.values(HOME_PACKAGES).map((item) => (
          <button
            type="button"
            key={item.id}
            onClick={() => choose(item.id)}
            className={
              "home-package-card " +
              (selected === item.id ? "active" : "")
            }
          >
            <div className="home-package-card-header">
              <span>
                {item.id === "premium"
                  ? "THE PREMIUM COLLECTION"
                  : "THE DELUXE COLLECTION"}
              </span>
              <div className="home-package-check">
                {selected === item.id && <Check size={16} />}
              </div>
            </div>

            <div className={"home-package-visual " + item.id}>
              <div className="home-package-building">
                <div className="home-package-roof" />
                <div className="home-package-building-body">
                  <div className="home-package-window" />
                  <div className="home-package-door" />
                  <div className="home-package-window" />
                </div>
              </div>
            </div>

            <div className="home-package-details">
              <h2>{item.name}</h2>
              <p className="home-package-tagline">
                {item.tagline}
              </p>

              <div className="home-package-specs">
                <span>
                  <Maximize2 size={17} />
                  {item.minSquareFeet.toLocaleString()}–
                  {item.maxSquareFeet.toLocaleString()} sq ft
                </span>
                <span>
                  <BedDouble size={17} />
                  Up to {item.maxBedrooms} bedrooms
                </span>
                <span>
                  <Bath size={17} />
                  Up to {item.maxBathrooms} bathrooms
                </span>
              </div>

              <div className="home-package-features">
                {item.features.map((feature) => (
                  <div key={feature}>
                    <Check size={16} />
                    {feature}
                  </div>
                ))}
              </div>

              <div className="home-package-action">
                {selected === item.id
                  ? "Selected collection"
                  : "Select collection"}
                <ArrowRight size={18} />
              </div>
            </div>
          </button>
        ))}
      </section>

      <section className="home-package-config">
        <div className="home-packages-eyebrow">
          PERSONALIZE YOUR HOME
        </div>
        <h2>Define your space.</h2>
        <p>
          Start with your preferred home size and room count.
          Your collection determines the available options.
        </p>

        <div className="home-package-fields">
          <label>
            Square footage
            <input
              type="number"
              value={squareFeet}
              min={pkg.minSquareFeet}
              max={pkg.maxSquareFeet}
              onChange={(e) =>
                setSquareFeet(Number(e.target.value))
              }
            />
          </label>

          <label>
            Bedrooms
            <input
              type="number"
              value={bedrooms}
              min={1}
              max={pkg.maxBedrooms}
              onChange={(e) =>
                setBedrooms(Number(e.target.value))
              }
            />
          </label>

          <label>
            Bathrooms
            <input
              type="number"
              value={bathrooms}
              min={1}
              max={pkg.maxBathrooms}
              onChange={(e) =>
                setBathrooms(Number(e.target.value))
              }
            />
          </label>
        </div>

        {errors.length > 0 && (
          <div className="home-package-errors">
            {errors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        )}

        <div className="home-package-bottom">
          <span>{pkg.name} Collection</span>
          <button
            disabled={errors.length > 0}
            onClick={continueDesigning}
          >
            Explore Floor Plans
            <ArrowRight size={18} />
          </button>
        </div>
      </section>
    </main>
  );
}
