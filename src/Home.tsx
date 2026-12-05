import { Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import type { RootState } from "./redux-store/store";
import { ROLE_DASHBOARDS } from "./config/RoleMismatchPrompt";
import { ContactSection } from "./mainComponents/Home/ContactSection";
import { EmiCalculator } from "./mainComponents/Home/EmiCalculator";
import { FeaturesSection } from "./mainComponents/Home/FeatureSection";

import { Footer } from "./mainComponents/Home/Footer";

import NewUI from "./mainComponents/Home/NewUI";
import { RevealOnScroll } from "./mainComponents/Home/RevealOnScroll";
// import UnderDevelopment from "./mainComponents/UnderDevelopment";
import AvailableModel from "./mainComponents/Home/AvailableModel";
import ServiceDetails from "./mainComponents/Home/ServiceDetails";

import GoogleReviews from "./mainComponents/Reviews/GoogleReviews";
// import UnderDevelopment from "./mainComponents/UnderDevelopment";

function Home() {
  // A signed-in staff session never sees the marketing page — straight to the
  // role's own dashboard. Customers stay: the public site is theirs to browse.
  const { token, isAuthenticated, user } = useSelector(
    (state: RootState) => state.auth,
  );
  const dashboard = user?.role ? ROLE_DASHBOARDS[user.role] : undefined;
  if (token && isAuthenticated && dashboard) {
    return <Navigate to={dashboard} replace />;
  }

  return (
    <div className='min-h-screen flex flex-col'>
      <NewUI />
      <main>
        {/* <UnderDevelopment /> */}
        <RevealOnScroll minHeight={600}>
          <AvailableModel />
        </RevealOnScroll>
        <RevealOnScroll>
          <ServiceDetails />
        </RevealOnScroll>

        <br />
        <br />
        <RevealOnScroll>
          <EmiCalculator />
        </RevealOnScroll>
        <br />
        <br />
        <RevealOnScroll>
          <FeaturesSection />
        </RevealOnScroll>
        <br />
        <br />
        <RevealOnScroll>
          <ContactSection />
        </RevealOnScroll>
        <br />

        <RevealOnScroll>
          <GoogleReviews />
        </RevealOnScroll>
        <br />
        <RevealOnScroll minHeight={400}>
          <Footer />
        </RevealOnScroll>
      </main>
    </div>
  );
}

export default Home;
