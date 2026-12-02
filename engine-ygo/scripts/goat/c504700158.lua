--群雄割拠
--Rivalry of Warlords (GOAT)
--Ignores cards without race (Magical hats)
--Learn Retro goat version: a monster of a different Type can be Tribute Summoned when its Tributes can take every face-up monster you control (and then must), per the Goat rulings "If you have only 1 monster on the field face-up, you may Tribute it for a monster that is a different Type" and "If you have 2 monsters on the field face-up of the same Type, you cannot Tribute 1 of them".
local s,id=GetID()
function s.initial_effect(c)
	--Activate
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_ACTIVATE)
	e1:SetCode(EVENT_FREE_CHAIN)
	e1:SetHintTiming(TIMING_STANDBY_PHASE,TIMING_STANDBY_PHASE+TIMINGS_CHECK_MONSTER)
	e1:SetTarget(s.acttg)
	c:RegisterEffect(e1)
	--adjust
	local e2=Effect.CreateEffect(c)
	e2:SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)
	e2:SetProperty(EFFECT_FLAG_IGNORE_IMMUNE)
	e2:SetCode(EVENT_ADJUST)
	e2:SetRange(LOCATION_SZONE)
	e2:SetOperation(s.adjustop)
	c:RegisterEffect(e2)
	--cannot summon,spsummon,flipsummon
	local e4=Effect.CreateEffect(c)
	e4:SetType(EFFECT_TYPE_FIELD)
	e4:SetRange(LOCATION_SZONE)
	e4:SetCode(EFFECT_FORCE_SPSUMMON_POSITION)
	e4:SetProperty(EFFECT_FLAG_PLAYER_TARGET)
	e4:SetTargetRange(1,1)
	e4:SetTarget(s.sumlimit)
	e4:SetValue(POS_FACEDOWN)
	c:RegisterEffect(e4)
	local e5=e4:Clone()
	e5:SetCode(EFFECT_CANNOT_SUMMON)
	e5:SetTarget(s.nslimit)
	c:RegisterEffect(e5)
	--2005: Tributing every face-up monster for a different Type is allowed; those face-up monsters must be the Tributes
	local e7=Effect.CreateEffect(c)
	e7:SetType(EFFECT_TYPE_FIELD)
	e7:SetCode(EFFECT_TRIBUTE_LIMIT)
	e7:SetRange(LOCATION_SZONE)
	e7:SetTargetRange(LOCATION_HAND,LOCATION_HAND)
	e7:SetTarget(s.trtg)
	e7:SetValue(s.trval)
	c:RegisterEffect(e7)
	local e6=e4:Clone()
	e6:SetCode(EFFECT_CANNOT_FLIP_SUMMON)
	c:RegisterEffect(e6)
end
s[0]=0
s[1]=0
function s.acttg(e,tp,eg,ep,ev,re,r,rp,chk)
	if chk==0 then return true end
	s[0]=0
	s[1]=0
end
function s.faceupfil(c)
	return c:IsFaceup() and c:GetRace()~=0
end
function s.sumlimit(e,c,sump,sumtype,sumpos,targetp)
	local rc=s.getrace(Duel.GetMatchingGroup(s.faceupfil,targetp or sump,LOCATION_MZONE,0,nil))
	if rc==0 then return false end
	return c:GetRace()~=rc
end
function s.nslimit(e,c,sump,sumtype,sumpos,targetp)
	local g=Duel.GetMatchingGroup(s.faceupfil,targetp or sump,LOCATION_MZONE,0,nil)
	local rc=s.getrace(g)
	if rc==0 or c:GetRace()==rc then return false end
	--2005: allowed if the Tributes can take all of your face-up monsters
	local _,max=c:GetTributeRequirement()
	return not (max and max>0 and #g<=max)
end
function s.trtg(e,c)
	local g=Duel.GetMatchingGroup(s.faceupfil,c:GetControler(),LOCATION_MZONE,0,nil)
	local rc=s.getrace(g)
	if rc==0 or c:GetRace()==rc then return false end
	local min=c:GetTributeRequirement()
	return min and min>0 and #g>=min
end
function s.trval(e,c)
	return not s.faceupfil(c)
end
function s.getrace(g)
	local arc=0
	local tc=g:GetFirst()
	for tc in aux.Next(g) do
		arc=(arc|tc:GetRace())
	end
	return arc
end
function s.rmfilter(c,rc)
	return c:GetRace()==rc
end
function s.adjustop(e,tp,eg,ep,ev,re,r,rp)
	local phase=Duel.GetCurrentPhase()
	if (phase==PHASE_DAMAGE and not Duel.IsDamageCalculated()) or phase==PHASE_DAMAGE_CAL then return end
	local g1=Duel.GetMatchingGroup(s.faceupfil,tp,LOCATION_MZONE,0,nil)
	local g2=Duel.GetMatchingGroup(s.faceupfil,tp,0,LOCATION_MZONE,nil)
	local c=e:GetHandler()
	if #g1==0 then s[tp]=0
	else
		local rac=s.getrace(g1)
		if (rac&rac-1)~=0 then
			if s[tp]==0 or (s[tp]&rac)==0 then
				Duel.Hint(HINT_SELECTMSG,tp,aux.Stringid(id,0))
				rac=Duel.AnnounceRace(tp,1,rac)
			else rac=s[tp] end
		end
		g1:Remove(s.rmfilter,nil,rac)
		s[tp]=rac
	end
	if #g2==0 then s[1-tp]=0
	else
		local rac=s.getrace(g2)
		if (rac&rac-1)~=0 then
			if s[1-tp]==0 or (s[1-tp]&rac)==0 then
				Duel.Hint(HINT_SELECTMSG,1-tp,aux.Stringid(id,0))
				rac=Duel.AnnounceRace(1-tp,1,rac)
			else rac=s[1-tp] end
		end
		g2:Remove(s.rmfilter,nil,rac)
		s[1-tp]=rac
	end
	g1:Merge(g2)
	if #g1>0 then
		Duel.SendtoGrave(g1,REASON_RULE)
		Duel.Readjust()
	end
end