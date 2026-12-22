const AGE_TRACKS = ["under10", "age10to20", "over20"];

const resolveAgeTrack = (age) => {
  if (age === null || age === undefined || age === "") return "age10to20";
  const numericAge = Number(age);
  if (!Number.isFinite(numericAge) || numericAge < 0) return "age10to20";
  if (numericAge < 10) return "under10";
  if (numericAge <= 20) return "age10to20";
  return "over20";
};

const calculateAge = (student) => {
  if (student?.birthDate) {
    const birthDate = new Date(student.birthDate);
    if (!Number.isNaN(birthDate.getTime())) {
      const now = new Date();
      let age = now.getFullYear() - birthDate.getFullYear();
      if (
        now.getMonth() < birthDate.getMonth() ||
        (now.getMonth() === birthDate.getMonth() &&
          now.getDate() < birthDate.getDate())
      ) {
        age -= 1;
      }
      if (age >= 0) return age;
    }
  }
  if (Number.isFinite(student?.age)) return student.age;
  const ageOrGrade = Number.parseInt(student?.ageOrGrade, 10);
  return Number.isFinite(ageOrGrade) && ageOrGrade >= 0 ? ageOrGrade : null;
};

const normalizeAgeTrack = (ageTrack) =>
  ageTrack === "over10" ? "age10to20" : AGE_TRACKS.includes(ageTrack) ? ageTrack : null;

const resolveStudentAgeTrack = (student) => resolveAgeTrack(calculateAge(student));

module.exports = {
  AGE_TRACKS,
  calculateAge,
  normalizeAgeTrack,
  resolveAgeTrack,
  resolveStudentAgeTrack,
};
